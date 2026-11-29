import { describe,it,expect } from 'vitest';
import { calendarMonth,shiftCalendarMonth,calendarDays,brasiliaMonth } from './editorial-calendar';
describe('editorial calendar navigation',()=>{
 it('validates month keys',()=>{expect(calendarMonth('2026-11')).toBe(true);expect(calendarMonth('2026-13')).toBe(false);expect(calendarMonth('bad')).toBe(false);});
 it('crosses year boundaries',()=>{expect(shiftCalendarMonth('2026-12',1)).toBe('2027-01');expect(shiftCalendarMonth('2027-01',-1)).toBe('2026-12');});
 it('builds complete weeks starting Monday',()=>{const cells=calendarDays('2026-11');expect(cells[6]).toBe('2026-11-01');expect(cells[7]).toBe('2026-11-02');expect(cells.length%7).toBe(0);expect(cells.filter(Boolean)).toHaveLength(30);});
 it('uses Brasília month at UTC boundary',()=>{expect(brasiliaMonth(new Date('2026-12-01T01:00:00Z'))).toBe('2026-11');});
});
