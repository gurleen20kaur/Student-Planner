import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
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
  imports: [DatePipe, MatButtonModule, MatCardModule],
  template: `
    <mat-card appearance="outlined" class="import-card" role="region" aria-labelledby="import-heading">
      <h3 id="import-heading">Import a course outline</h3>
      <p class="muted">Upload the PDF from your course page. Class times become weekly blocks and dated assignments,
        quizzes and exams become tasks. You choose what gets added.</p>

      <div class="upload-row">
        <!-- A real button opens the hidden picker, so keyboard users get a normal focus ring and Enter/Space. -->
        <button matButton="filled" type="button" class="upload-btn" [disabled]="busy()" (click)="picker.click()">
          {{ busy() ? 'Reading…' : 'Choose PDF' }}
        </button>
        <input #picker type="file" class="pdf-input" accept="application/pdf,.pdf" tabindex="-1" aria-hidden="true"
               [disabled]="busy()" (change)="onFile($event)" />
        @if (fileName()) { <span class="file-name">{{ fileName() }}</span> }
      </div>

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
        <div class="row-actions">
          <button matButton="filled" type="button" class="add-selected" [disabled]="!selectedCount()" (click)="addSelected()">
            Add selected ({{ selectedCount() }})
          </button>
          <button matButton="outlined" type="button" class="discard" (click)="reset()">Discard</button>
        </div>
      </div>
      }
    </mat-card>
  `,
  styles: `
    .import-card { box-sizing: border-box; max-width: var(--page-max); margin: var(--space-4) auto; padding: var(--space-5) var(--space-6); }
    h3 { margin: 0 0 var(--space-1); } h4 { margin: var(--space-4) 0 var(--space-1); }
    .muted { margin: 0 0 var(--space-4); font-size: 14px; }
    .upload-row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); }
    .pdf-input { position: absolute; width: 1px; height: 1px; opacity: 0; }
    .file-name { font-size: 14px; overflow-wrap: anywhere; }
    .import-message { font-weight: 600; }
    ul { list-style: none; padding: 0; margin: 0; display: grid; gap: var(--space-1); }
    li label { display: flex; gap: var(--space-2); align-items: baseline; font-size: 14px; overflow-wrap: anywhere; }
    .note { font-size: 12px; padding: 0 6px; border-radius: var(--radius-pill); background: var(--c-rose-soft); border: 1px solid var(--c-rose); }
    .row-actions { margin-top: var(--space-4); }
    @media (max-width: 600px) { .import-card { margin: var(--space-2); padding: var(--space-4); } }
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
