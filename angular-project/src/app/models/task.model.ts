export type Priority = 'Low' | 'Medium' | 'High';
export type Status = 'To Do' | 'Doing' | 'Done';

export const STATUSES: readonly Status[] = ['To Do', 'Doing', 'Done'];
export const PRIORITIES: readonly Priority[] = ['High', 'Medium', 'Low'];

export interface Task {
  id: string;
  title: string;
  completed: boolean;
  status: Status;
  dueDate?: Date;
  priority?: Priority;
  /** Optional course or subject, e.g. "BIO 101". */
  course?: string;
  createdAt: Date;
}

/** Fields a user can change after a task is created. */
export type TaskChanges = Partial<Pick<Task, 'title' | 'status' | 'priority' | 'dueDate' | 'course'>>;

/** Fields a user can set when creating a task. */
export interface NewTask {
  title: string;
  priority?: Priority;
  dueDate?: Date;
  course?: string;
}
