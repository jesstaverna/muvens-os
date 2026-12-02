import { describe, expect, it } from 'vitest';
import { validDay, validTime, updateBriefTime, editorialStatus } from './editorial';

describe('Editorial content editing', () => {
  it('validates calendar dates without normalization', () => {
    expect(validDay('2027-01-29')).toBe(true);
    expect(validDay('2027-02-29')).toBe(false);
    expect(validDay('2028-02-29')).toBe(true);
    expect(validDay('2027-13-01')).toBe(false);
    expect(validDay('bad')).toBe(false);
  });
  it('validates local times', () => {
    expect(validTime('18:30')).toBe(true);
    expect(validTime('24:00')).toBe(false);
    expect(validTime('12:70')).toBe(false);
  });
  it('changes the posting time without losing briefing content', () => {
    const brief = 'Horário Brasília: 12:15\nCOPY / ROTEIRO\nCard 1: Exemplo\n\nLEGENDA\nTexto';
    expect(updateBriefTime(brief, '18:30')).toBe(brief.replace('12:15', '18:30'));
    expect(updateBriefTime(brief, '')).toBe(brief.replace('Horário Brasília: 12:15\n', ''));
    expect(updateBriefTime('COPY\nTexto', '09:00')).toBe('Horário Brasília: 09:00\nCOPY\nTexto');
  });
  it('does not confuse approved content with a published post', () => {
    expect(editorialStatus('aprovado').label).toBe('Aprovado');
    expect(editorialStatus('entregue').label).toBe('Entregue');
    expect(editorialStatus('concluido').label).toBe('Concluído');
  });
});
