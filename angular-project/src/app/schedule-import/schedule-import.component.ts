import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { isSameDay } from 'date-fns';

import { ScheduleService } from '../schedule.service';
import { TaskListService } from '../task.service';
import { DAY_NAMES, NewBlock } from '../models/schedule-block.model';
import { FoundDeadline, parseOutline } from './outline-parser';
import { extractPdfText } from './pdf-text';

interface Pick<T> { item: T; selected: boolean; note?: string }

/**
 * Upload a course outline PDF; found weekly class times and dated deadlines are listed for review,
 * and only the ticked ones are added (blocks to the schedule, deadlines as tasks).
 */
@Component({
  selector: 'app-schedule-import',
  imports: [DatePipe],
  template: `
    <section class="import-card" aria-labelledby="import-heading">
      <h3 id="import-heading">Import a course outline</h3>
      <p class="muted">Upload the PDF from your course page. Class times become weekly blocks and dated assignments,
        quizzes and exams become tasks. You choose what gets added.</p>

      <label class="upload-btn">
        {{ busy() ? 'Reading…' : 'Choose PDF' }}
        <input type="file" class="pdf-input" accept="application/pdf,.pdf" [disabled]="busy()" (change)="onFile($event)" />
      </label>
      @if (fileName()) { <span class="file-name">{{ fileName() }}</span> }

      @if (message()) { <p class="import-message" role="status">{{ message() }}</p> }

      @if (blocks().length || deadlines().length) {
      <div class="review">
        @if (blocks().length) {
        <h4>Weekly schedule ({{ blocks().length }})</h4>
        <ul class="found-blocks">
          @for (b of blocks(); track $index) {
          <li>
            <label>
              <input type="checkbox" [checked]="b.selected" (change)="b.selected = !b.selected; touch()" />
              <strong>{{ day(b.item.dayOfWeek) }} {{ b.item.start }}–{{ b.item.end }}</strong>
              {{ b.item.title }}@if (b.item.location) { · {{ b.item.location }} }
              @if (b.note) { <em class="note">{{ b.note }}</em> }
            </label>
          </li>
          }
        </ul>
        }
        @if (deadlines().length) {
        <h4>Deadlines ({{ deadlines().length }})</h4>
        <ul class="found-deadlines">
          @for (d of deadlines(); track $index) {
          <li>
            <label>
              <input type="checkbox" [checked]="d.selected" (change)="d.selected = !d.selected; touch()" />
              <strong>{{ d.item.dueDate | date: 'EEE, MMM d, y' }}</strong> {{ d.item.title }}
              @if (d.note) { <em class="note">{{ d.note }}</em> }
            </label>
          </li>
          }
        </ul>
        }
        <div class="actions">
          <button type="button" class="add-selected" [disabled]="!selectedCount()" (click)="addSelected()">
            Add selected ({{ selectedCount() }})
          </button>
          <button type="button" class="discard" (click)="reset()">Discard</button>
        </div>
      </div>
      }
    </section>
  `,
  styles: `
    .import-card { background: var(--c-cream); border-radius: 10px; margin: 1rem; padding: 1.5rem 2rem; max-width: 1450px;
      border: 1px solid var(--c-line); color: var(--c-ink); }
    h3 { margin: 0 0 .25rem; } h4 { margin: 1rem 0 .25rem; }
    .muted { margin: 0 0 1rem; font-size: 14px; }
    .upload-btn { display: inline-block; cursor: pointer; border-radius: 999px; padding: .5rem 1.1rem; font-weight: 600;
      background: var(--c-primary); color: var(--c-on-primary); }
    .upload-btn:focus-within { outline: 2px solid var(--c-accent); outline-offset: 2px; }
    .pdf-input { position: absolute; width: 1px; height: 1px; opacity: 0; }
    .file-name { margin-left: .75rem; font-size: 14px; }
    .import-message { font-weight: 600; }
    ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 4px; }
    li label { display: flex; gap: .5rem; align-items: baseline; font-size: 14px; }
    .note { font-size: 12px; padding: 0 6px; border-radius: 999px; background: var(--c-rose-soft); border: 1px solid var(--c-rose); }
    .actions { display: flex; gap: .5rem; margin-top: 1rem; }
    .actions button { border-radius: 999px; padding: .45rem 1rem; font-weight: 600; cursor: pointer; border: 1px solid var(--c-line); }
    .add-selected { background: var(--c-primary); color: var(--c-on-primary); border-color: var(--c-primary) !important; }
    .add-selected:disabled { opacity: .5; cursor: default; }
    .discard { background: var(--c-surface); color: var(--c-ink); }
  `,
})
export class ScheduleImportComponent {
  private readonly schedule = inject(ScheduleService);
  private readonly tasks = inject(TaskListService);

  readonly busy = signal(false);
  readonly fileName = signal('');
  readonly message = signal('');
  readonly blocks = signal<Pick<NewBlock>[]>([]);
  readonly deadlines = signal<Pick<FoundDeadline>[]>([]);
  private readonly version = signal(0); // bumped when a checkbox flips, since items are mutated in place
  readonly selectedCount = computed(() => {
    this.version();
    return [...this.blocks(), ...this.deadlines()].filter(p => p.selected).length;
  });

  async onFile(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // so choosing the same file again still fires (change)
    if (!file) return;
    this.reset();
    this.fileName.set(file.name);
    if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
      this.message.set('That isn’t a PDF. Choose the course outline as a .pdf file.');
      return;
    }
    this.busy.set(true);
    try {
      this.review(await extractPdfText(file));
    } catch (err) {
      console.warn('Course outline could not be read', err);
      this.message.set('Couldn’t read that PDF. It may be damaged or password-protected.');
    } finally {
      this.busy.set(false);
    }
  }

  /** Parses outline text into reviewable picks; things already in the planner start unticked. */
  review(text: string) {
    if (!text.trim()) {
      this.message.set('This PDF has no selectable text (it may be a scanned image), so nothing could be found.');
      return;
    }
    const found = parseOutline(text);
    this.blocks.set(found.blocks.map(item => {
      const exists = this.schedule.blocks.some(b =>
        b.title === item.title && b.dayOfWeek === item.dayOfWeek && b.start === item.start && b.end === item.end);
      const clash = !exists && this.schedule.overlapsWith(item).length > 0;
      return { item, selected: !exists, note: exists ? 'already in schedule' : clash ? 'overlaps another block' : undefined };
    }));
    this.deadlines.set(found.deadlines.map(item => {
      const exists = this.tasks.tasks.some(t => t.title === item.title && !!t.dueDate && isSameDay(t.dueDate, item.dueDate));
      return { item, selected: !exists, note: exists ? 'already a task' : undefined };
    }));
    this.message.set(found.blocks.length || found.deadlines.length
      ? `Found ${plural(found.blocks.length, 'class time')} and ${plural(found.deadlines.length, 'deadline')}${found.course ? ` for ${found.course}` : ''}. Untick anything you don’t want.`
      : 'No class times or dated deadlines were found in this outline.');
  }

  addSelected() {
    let blocks = 0, tasks = 0;
    for (const p of this.blocks()) if (p.selected && this.schedule.addBlock(p.item).ok) blocks++;
    for (const p of this.deadlines()) {
      if (p.selected && this.tasks.addTask({ title: p.item.title, dueDate: p.item.dueDate, course: p.item.course })) tasks++;
    }
    this.blocks.set([]);
    this.deadlines.set([]);
    this.message.set(`Added ${plural(blocks, 'schedule block')} and ${plural(tasks, 'task')}.`);
  }

  reset() {
    this.blocks.set([]);
    this.deadlines.set([]);
    this.message.set('');
    this.fileName.set('');
  }

  touch() {
    this.version.update(v => v + 1);
  }

  day(d: number) {
    return DAY_NAMES[d].slice(0, 3);
  }
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
