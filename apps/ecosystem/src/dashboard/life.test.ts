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
