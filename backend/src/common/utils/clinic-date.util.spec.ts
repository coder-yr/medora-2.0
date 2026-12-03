import {
  getCalendarWeekday,
  getClinicCompactDate,
  getClinicDateString,
  getClinicTimeString,
} from './clinic-date.util';

describe('clinic-date.util (Asia/Kolkata IST correctness)', () => {
  it('resolves IST midnight rollover accurately when UTC is still previous day', () => {
    // 18:35 UTC == 00:05 IST next day
    const postMidnightIst = new Date('2026-12-03T18:35:00.000Z');
    expect(getClinicDateString(postMidnightIst, 'Asia/Kolkata')).toBe('2026-12-04');
    expect(getClinicCompactDate(postMidnightIst, 'Asia/Kolkata')).toBe('20261204');
    expect(getClinicTimeString(postMidnightIst, 'Asia/Kolkata')).toBe('00:05');

    // 18:29 UTC == 23:59 IST same day
    const preMidnightIst = new Date('2026-12-03T18:29:59.000Z');
    expect(getClinicDateString(preMidnightIst, 'Asia/Kolkata')).toBe('2026-12-03');
    expect(getClinicTimeString(preMidnightIst, 'Asia/Kolkata')).toBe('23:59');
  });

  it('computes weekday independently of host timezone', () => {
    // 2026-12-03 is Thursday (4)
    expect(getCalendarWeekday('2026-12-03')).toBe(4);
    // 2026-12-06 is Sunday (0)
    expect(getCalendarWeekday('2026-12-06')).toBe(0);
  });
});
