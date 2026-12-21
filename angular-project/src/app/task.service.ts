import { Injectable, inject } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { Task, Priority } from './models/task.model';
import { TaskStorage } from './task-storage';

@Injectable({ providedIn: 'root' })
export class TaskListService {
  private readonly storage = inject(TaskStorage);
  private readonly tasksSubject = new BehaviorSubject<Task[]>(this.storage.load());
  readonly tasks$ = this.tasksSubject.asObservable();

  get tasks(): Task[] {
    return this.tasksSubject.value;
  }

  addTask(title: string, priority?: Priority, dueDate?: Date) {
    const trimmed = title.trim();
    if (!trimmed) return;

    const task: Task = {
      id: crypto.randomUUID(),
      title: trimmed,
      completed: false,
      status: 'To Do',
      dueDate,
      priority,
      createdAt: new Date(),
    };

    this.commit([...this.tasks, task]);
  }

  removeTask(id: string) {
    this.commit(this.tasks.filter(t => t.id !== id));
  }

  setDone(id: string, checked: boolean) {
    this.commit(
      this.tasks.map(t =>
        t.id === id
          ? { ...t, status: checked ? 'Done' : 'Doing', completed: checked }
          : t
      )
    );
  }

  setPriority(id: string, priority: Priority | undefined) {
    this.commit(this.tasks.map(t => (t.id === id ? { ...t, priority } : t)));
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
