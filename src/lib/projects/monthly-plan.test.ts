import {it,expect} from 'vitest';
import {parseMonthlyPlan,monthlyTotals,monthlyTitle} from './monthly-plan';
function form(){const fd=new FormData();fd.set('monthly_period','2027-01');fd.set('monthly_strategy','Autoridade');fd.set('monthly_objectives','Leads');fd.set('planned_reels','4');fd.set('done_reels','2');fd.set('planned_email','2');return fd;}
it('registra quantidades e progresso por formato',()=>{const p=parseMonthlyPlan(form())!;expect(monthlyTotals(p)).toEqual({planned:6,done:2});expect(monthlyTitle(p.period)).toContain('janeiro de 2027');});
it('rejeita contagens inválidas, mês inválido e outros sem descrição',()=>{const fd=form();fd.set('done_reels','5');expect(parseMonthlyPlan(fd)).toBeNull();fd.set('done_reels','2');fd.set('planned_outros','1');expect(parseMonthlyPlan(fd)).toBeNull();fd.set('monthly_other','Podcast');expect(parseMonthlyPlan(fd)).not.toBeNull();fd.set('monthly_period','2027-13');expect(parseMonthlyPlan(fd)).toBeNull();});
