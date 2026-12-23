# Student Planner

[![CI](https://github.com/gurleen20kaur/Student-Planner/actions/workflows/ci.yml/badge.svg)](https://github.com/gurleen20kaur/Student-Planner/actions/workflows/ci.yml)

An Angular app for students to keep track of tasks, deadlines and their weekly class and study schedule. Everything is saved in the browser under a local profile, so it is still there the next time you open the app. It works on desktop and on phones (down to 375px wide).

## Features

**Profiles**
- Sign in by typing your name. There is no password and no server. Profiles live in this browser only.
- Each profile has its own tasks and schedule. You can rename it, switch profiles or sign out from the name button in the header.
- Pages other than the sign-in page need a signed-in profile; if you open one while signed out, you go to sign in first and then back to the page.

**Dashboard**
- Task counts by status (To Do, Doing, Done) and a completion bar.
- Tasks by priority.
- Overdue, due today and next 7 days lists.

**My Daily To-Do's**
- Add a task with a title, optional course, priority (Low, Medium, High) and due date.
- Click a task's status to move it along To Do → Doing → Done, or tick the checkbox to mark it done.
- Edit any task inline (Escape cancels).
- Search by title, filter by status and priority, and sort by created date, due date or priority.
- Overdue tasks are highlighted in rose and tasks due today in blue.
- Removing a task, removing completed tasks and "Empty To Do List" all ask for confirmation first.

**My Calendar**
- Month and day views of every task with a due date, coloured by priority. Done tasks are greyed out.
- Click a day to add a task due that day. Click a task to edit or delete it. Changes show up on the To-Do list and dashboard straight away, and the other way round.

**My Weekly Schedule**
- Week and day views of your recurring class, study and other blocks, together with your tasks.
- Click a time slot (or "+ Add block") to add a block. It repeats every week on that weekday.
- A block's end time must be after its start time. If a block overlaps another one you get a warning, but you can still save it.
- **Import a course outline:** upload a course outline PDF and the app finds class times (they become weekly blocks) and dated assignments, quizzes and exams (they become tasks). You review the list and untick anything you don't want before it is added. Items already in your planner start unticked. Scanned PDFs without selectable text can't be read.

**Reminders**
- When the app opens (or right after you sign in), a message lists unfinished tasks due today or tomorrow, with a button that takes you to the To-Do list.

**Layout and accessibility**
- One Angular Material style and a five-colour palette on every page. Shared colour and spacing variables are in `src/styles.css`.
- Phone layout: forms stack, the tabs use short labels, and the week grid scrolls sideways inside its card.
- Every field has a label, keyboard focus is always visible, there is a "Skip to content" link, and dialogs trap focus. Confirm dialogs put focus on Cancel.

## Getting started

You need [Node.js](https://nodejs.org/) 20.19+, 22.12+ or 24 (CI uses Node 22) and npm.

```bash
cd angular-project
npm ci
npm start
```

Then open http://localhost:4200 and sign in with any name.

## Scripts

Run these from `angular-project/`.

| Command | What it does |
| --- | --- |
| `npm start` | Runs the dev server on http://localhost:4200 and reloads on changes. |
| `npm run build` | Production build into `dist/angular-project/`. |
| `npm run watch` | Development build that rebuilds on changes. |
| `npm test` | Runs the unit tests in Chrome and watches for changes. |
| `npm run test:ci` | Runs the tests once in headless Chrome with code coverage. This is what CI runs. |

You can also run the tests the way the project's goals describe:

```bash
npx ng test --watch=false --browsers=ChromeHeadless --code-coverage
```

The coverage report is written to `coverage/angular-project/` (open `index.html`). The run fails if coverage drops below 80%, both overall and for each service and helper file (components count only toward the overall total). The limits are set in `karma.conf.js`.

## Continuous integration

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every push and pull request:
1. `npm ci`
2. `npm run build`
3. `npm run test:ci` (headless tests with coverage and the 80% floor)

The coverage totals appear in the run's summary, and the full HTML report is uploaded as the `coverage` artifact.

## How data is stored

Everything is kept in the browser's `localStorage`, nothing is sent anywhere:

| Key | Contents |
| --- | --- |
| `student-planner.users.v1` | Saved profiles and who is signed in. |
| `student-planner.tasks.v1:<profile id>` | That profile's tasks. |
| `student-planner.schedule.v1:<profile id>` | That profile's weekly schedule blocks. |

Clearing the site's data in the browser removes all profiles, tasks and schedules.

## Project structure

```
angular-project/src/app/
  app.component.*        Header, tabs, profile button and the due-soon reminder
  app.routes.ts          Routes and page titles; auth.guard.ts protects the signed-in pages
  user.service.ts        Local profiles and per-profile storage keys
  task.service.ts        Tasks (add, edit, status, remove), saved via task-storage.ts
  schedule.service.ts    Weekly blocks, validation and overlap checks, saved via schedule-storage.ts
  models/                Task and ScheduleBlock types
  welcome/               Sign-in page and profile dialog
  dash-board/            Dashboard
  task-list/             To-Do page, plus filters, sorting, due-state and reminder helpers
  calendar/              Shared calendar (month/week/day), task and block dialogs, event colours
  calendar-view/         My Calendar page
  weekly-view/           My Weekly Schedule page
  schedule-import/       Course outline PDF import (PDF.js text extraction and parser)
  shared/                Confirm dialog
```

## Built with

Angular 20 (standalone components and signals), Angular Material 20, [angular-calendar](https://github.com/mattlewis92/angular-calendar) with date-fns, and PDF.js (loaded only when you import a PDF). Tests use Jasmine and Karma.
