import { expect,it } from 'vitest';
import { compareDays,daily,defaults,reviewPeriod } from './life';
import { emptyData } from './data';
import { validateSettings } from '../modules/groei/domain';

it('prioritises deadlines and honours a dismissal without changing sources',()=>{
  const day='2026-12-15';
  const p=defaults(day);
  const data={...emptyData,groei:{activeGoals:1,openActions:1,overdueActions:1,habitsOpenToday:2}};
  const get=()=>daily(data,new Date(day+'T09:00:00'),p);
  expect(get().focus?.href).toBe('/groei/acties');
  p.ignored.push('/groei/acties');
  expect(get().focus?.href).toBe('/groei/gewoontes');
  expect(get().choices.map(candidate => candidate.href)).not.toContain('/groei/acties');
  p.suggestions = false;
  expect(get().choices).toEqual([]);
  expect(data.groei.openActions).toBe(1);
  const row={id:'ugs',meaning35:'',updatedAt:new Date().toISOString(),life:p};
  expect(()=>validateSettings(row)).not.toThrow();
  expect(()=>validateSettings({...row,life:{...p,reviewDay:8}})).toThrow();
});
it('counts distinct local days and handles year boundaries',()=>{
  expect(reviewPeriod('2027-01-01',2)).toBe('2026-12-28');
  expect(reviewPeriod('2026-12-15',4)).toBe('2026-10-01');
  expect(compareDays([{date:'2026-12-31'},{date:'2026-12-31'},{date:'2027-01-01'}],'2027-01-01',1)).toMatchObject({current:1,before:1});
});

it('uses a matching training registration once and leaves unmatched plans visible', () => {
  const day = '2026-12-15';
  const data = {
    ...emptyData,
    activities: [{ id: 'ride', type: 'bike' as const, startedAt: day + 'T09:00:00', durationMinutes: 25, distanceKm: null, notes: '', trainingId: 'bike' }],
    dayPlan: {
      due: 0, stale: 0, upcoming: 0, inbox: [], milestones: [],
      plans: [
        { id: 'a', title: 'Ochtendrit', date: day, minutes: 25, trainingId: 'bike' },
        { id: 'b', title: 'Avondrit', date: day, minutes: 20, trainingId: 'bike' },
        { id: 'c', title: 'Kracht', date: day, minutes: 35, trainingId: null }
      ]
    }
  };
  const result = daily(data, new Date(day + 'T11:00:00'), defaults(day));
  expect(result.pendingSessions.map(session => session.id)).toEqual(['b', 'c']);
  expect(result.minutes).toBe(55);
  expect(result.focus?.title).toBe('Avondrit');
});
