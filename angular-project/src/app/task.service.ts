import { Injectable, inject } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { NewTask, Priority, Status, STATUSES, Task, TaskChanges } from './models/task.model';
import { TaskStorage } from './task-storage';
import { UserService } from './user.service';

@Injectable({ providedIn: 'root' })
export class TaskListService {
  private readonly storage = inject(TaskStorage);
  private readonly tasksSubject = new BehaviorSubject<Task[]>(this.storage.load());
  readonly tasks$ = this.tasksSubject.asObservable();

  constructor() {
    // Root service lives for the app's lifetime, so this subscription never needs tearing down.
    inject(UserService).changed$.subscribe(() => this.tasksSubject.next(this.storage.load()));
  }

  get tasks(): Task[] {
    return this.tasksSubject.value;
  }

  /** Adds a task. Blank titles are ignored. Returns the new task, or null if nothing was added. */
  addTask(input: NewTask): Task | null {
    const title = input.title.trim();
    if (!title) return null;

    const task: Task = {
      id: crypto.randomUUID(),
      title,
      completed: false,
      status: 'To Do',
      dueDate: input.dueDate ?? undefined,
      priority: input.priority,
      course: cleanCourse(input.course),
      createdAt: new Date(),
    };

    this.commit([...this.tasks, task]);
    return task;
  }

  /**
   * Applies edits to one task. Only the keys present in `changes` are touched;
   * pass a key with `undefined` to clear an optional field.
   * A blank title is rejected and leaves the task unchanged.
   */
  updateTask(id: string, changes: TaskChanges): boolean {
    if ('title' in changes && !changes.title?.trim()) return false;
    if (!this.tasks.some(t => t.id === id)) return false;

    this.commit(this.tasks.map(t => (t.id === id ? applyChanges(t, changes) : t)));
    return true;
  }

  setStatus(id: string, status: Status) {
    this.updateTask(id, { status });
  }

  /** Moves a task one step along To Do → Doing → Done, and from Done back to To Do. */
  advanceStatus(id: string) {
    const task = this.tasks.find(t => t.id === id);
    if (!task) return;
    const next = STATUSES[(STATUSES.indexOf(task.status) + 1) % STATUSES.length];
    this.setStatus(id, next);
  }

  /** Checkbox behaviour: checked marks Done, unchecked returns the task to To Do. */
  setDone(id: string, checked: boolean) {
    this.setStatus(id, checked ? 'Done' : 'To Do');
  }

  setPriority(id: string, priority: Priority | undefined) {
    this.updateTask(id, { priority });
  }

  removeTask(id: string) {
    this.commit(this.tasks.filter(t => t.id !== id));
  }

  removeAll() {
    this.commit([]);
  }

  removeCompleted() {
    this.commit(this.tasks.filter(t => t.status !== 'Done'));
  }

  /** Every change goes through here so it is published and saved together. */
  private commit(tasks: Task[]) {
    this.tasksSubject.next(tasks);
    this.storage.save(tasks);
  }
}

function applyChanges(task: Task, changes: TaskChanges): Task {
  const next: Task = { ...task };
  if ('title' in changes) next.title = changes.title!.trim();
  if ('priority' in changes) next.priority = changes.priority;
  if ('dueDate' in changes) next.dueDate = changes.dueDate ?? undefined;
  if ('course' in changes) next.course = cleanCourse(changes.course);
  if ('status' in changes && changes.status) {
    next.status = changes.status;
    next.completed = changes.status === 'Done';
  }
  return next;
}

function cleanCourse(course: string | undefined): string | undefined {
  const trimmed = course?.trim();
  return trimmed ? trimmed : undefined;
}
