import { itemsLeft, parseSummary, startingChecklist, toItem } from '../src/domain/checklist';
import { splitAtDate, summaryWithChecklists } from '../src/domain/extraction-review';
import { maxPins, spreadPins } from '../src/domain/timeline';
import { widgetDeadlines } from '../src/services/widgets';

test('the checklist comes from what the AI found', () => {
  const summary = summaryWithChecklists('A grant.\n\nFor artists.', ['Students'], ['CV (2 pages at most)', 'Essay']);
  expect(parseSummary(summary)).toEqual({ text: 'A grant.\n\nFor artists.', documents: ['CV (2 pages at most)', 'Essay'], eligibility: ['Students'] });
  const items = startingChecklist({ summary });
  expect(items.map((item) => item.title)).toEqual(['Eligibility', 'CV', 'Essay', 'Submit the application']);
  expect(items[1]!.note).toBe('2 pages at most');
  expect(itemsLeft(items)).toBe(4);
});

test('an opportunity without AI details still has something to do', () => {
  expect(startingChecklist({ summary: null }).map((item) => item.title)).toEqual(['Submit the application']);
  expect(toItem('Transcript')).toEqual({ title: 'Transcript', done: false });
});

test.each([
  ['The deadline is February 15, 2027.', 'February 15, 2027'],
  ['Closes 15 February 2027 at noon', '15 February 2027'],
  ['Apply by 15th Feb', '15th Feb'],
  ['Due 2027-02-15!', '2027-02-15'],
  ['Until 15.02.2027.', '15.02.2027'],
])('finds the date in "%s"', (quote, date) => {
  const parts = splitAtDate(quote, '2027-02-15')!;
  expect(parts.date).toBe(date);
  expect(parts.before + parts.date + parts.after).toBe(quote);
});

test('highlights nothing when the quote has another date', () => {
  expect(splitAtDate('Opens February 1, 2027', '2027-02-15')).toBeNull();
  expect(splitAtDate('Room 215, 2027', '2027-02-15')).toBeNull();
});

test('timeline pins stay apart and inside', () => {
  const free = spreadPins([2, 21, 49], 490, 30);
  expect(free).toEqual([20, 210, 490]);
  const crowded = spreadPins([0, 0, 1, 48, 49, 49], 300, 30);
  crowded.slice(1).forEach((x, i) => expect(x - crowded[i]!).toBeGreaterThanOrEqual(30));
  expect(Math.min(...crowded)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...crowded)).toBeLessThanOrEqual(300);
  const full = spreadPins(Array(maxPins(300, 30)).fill(49), 300, 30);
  expect(full[0]).toBeGreaterThanOrEqual(0);
});

test('widgets get only open deadlines, soonest first', () => {
  const item = (id: string, localDate: string | null, status = 'SAVED') =>
    ({ id, title: id, status, deadline: { kind: localDate ? 'DATE_ONLY' : 'ROLLING', localDate, utcInstant: null } }) as any;
  const now = new Date(2026, 11, 29, 12);
  expect(widgetDeadlines([item('b', '2027-01-03'), item('a', '2026-12-29'), item('old', '2026-12-28'), item('none', null), item('done', '2027-01-01', 'APPLIED')], now))
    .toEqual([{ id: 'a', title: 'a', date: '2026-12-29' }, { id: 'b', title: 'b', date: '2027-01-03' }]);
});
