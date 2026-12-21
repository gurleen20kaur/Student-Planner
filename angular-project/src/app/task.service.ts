import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { Task, Priority } from './models/task.model';

@Injectable({ providedIn: 'root' })
export class TaskListService {
  private readonly tasksSubject = new BehaviorSubject<Task[]>([]);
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

    this.tasksSubject.next([...this.tasks, task]);
  }

  removeTask(id: string) {
    this.tasksSubject.next(this.tasks.filter(t => t.id !== id));
  }

  setDone(id: string, checked: boolean) {
    const updated: Task[] = this.tasks.map(t =>
      t.id === id
        ? { ...t, status: checked ? 'Done' : 'Doing', completed: checked }
        : t
    );
    this.tasksSubject.next(updated);
  }

  setPriority(id: string, priority: Priority | undefined) {
    this.tasksSubject.next(
      this.tasks.map(t => (t.id === id ? { ...t, priority } : t))
    );
  }

  removeAll() {
    this.tasksSubject.next([]);
  }

  removeCompleted() {
    this.tasksSubject.next(this.tasks.filter(t => t.status !== 'Done'));
  }
}
