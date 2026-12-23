import { parseOutline } from './outline-parser';

const today = new Date(2026, 11, 21); // Dec 21 2026

const outline = `
CHEM 110 – Introduction to Chemistry, Winter 2027
Instructor: Dr. Patel   Office hours: Tuesday 3:00-4:00pm, Room 310
Lectures: Monday and Wednesday 10:00 - 11:30, Room 204
Lab: Thursday 2:00-4:50pm, Location: Science Hall B12
Tutorial TTh 9:30am-10:20am
Weeks 3-4 cover stoichiometry
Assignment 1 due January 15
Quiz 1 – Fri, Jan 29, 2027 (in class)
Midterm exam: 2027-02-24
Final project report due 4/9/2027 at 11:59pm
Reading week Feb 15 - no classes
`;

describe('parseOutline', () => {
  const result = parseOutline(outline, today);

  it('finds the course code', () => {
    expect(result.course).toBe('CHEM 110');
  });

  it('turns weekly meeting lines into blocks, one per day', () => {
    const summary = result.blocks.map(b => `${b.title}|${b.type}|${b.dayOfWeek}|${b.start}-${b.end}|${b.location ?? ''}`);
    expect(summary).toEqual([
      'CHEM 110 Office hours|other|2|15:00-16:00|Room 310',
      'CHEM 110 Lecture|class|1|10:00-11:30|Room 204',
      'CHEM 110 Lecture|class|3|10:00-11:30|Room 204',
      'CHEM 110 Lab|class|4|14:00-16:50|Science Hall B12',
      'CHEM 110 Tutorial|class|2|09:30-10:20|',
      'CHEM 110 Tutorial|class|4|09:30-10:20|',
    ]);
  });

  it('turns dated assignment/exam lines into deadlines, ignoring dated lines without one', () => {
    const summary = result.deadlines.map(d => `${d.title}|${d.dueDate.toDateString()}|${d.course}`);
    expect(summary).toEqual([
      `Assignment 1|${new Date(2027, 0, 15).toDateString()}|CHEM 110`,
      `Quiz 1 – (in class)|${new Date(2027, 0, 29).toDateString()}|CHEM 110`,
      `Midterm exam|${new Date(2027, 1, 24).toDateString()}|CHEM 110`,
      `Final project report|${new Date(2027, 3, 9).toDateString()}|CHEM 110`,
    ]);
  });

  it('does not read week or page ranges as times', () => {
    expect(parseOutline('Monday: read pages 10-12').blocks).toEqual([]);
  });

  it('handles am/pm across noon and noon/midnight edges', () => {
    const b = parseOutline('Seminar Friday 11-12:30pm', today).blocks[0];
    expect([b.start, b.end]).toEqual(['11:00', '12:30']);
    const c = parseOutline('Class Mon 12pm-1:15pm', today).blocks[0];
    expect([c.start, c.end]).toEqual(['12:00', '13:15']);
  });

  it('puts yearless dates long past into next year, but keeps recent ones', () => {
    expect(parseOutline('Essay due Dec 1', today).deadlines[0].dueDate).toEqual(new Date(2026, 11, 1));
    expect(parseOutline('Essay due March 3', today).deadlines[0].dueDate).toEqual(new Date(2027, 2, 3));
  });

  it('marks study sessions as study blocks', () => {
    expect(parseOutline('Study group Sunday 6:00-8:00pm', today).blocks[0]).toEqual(
      jasmine.objectContaining({ title: 'Study', type: 'study', dayOfWeek: 0, start: '18:00', end: '20:00' }));
  });

  it('drops grade weights from assessment-table rows', () => {
    expect(parseOutline('Lab report 1 10% Jan 20', today).deadlines[0].title).toBe('Lab report 1');
  });

  it('returns nothing for text with no schedule', () => {
    expect(parseOutline('Welcome to the course!', today)).toEqual({ course: undefined, blocks: [], deadlines: [] });
  });
});
