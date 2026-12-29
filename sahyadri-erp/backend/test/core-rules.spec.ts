import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from '../src/common/guards/permissions.guard';
import { computeTopicSimilarity } from '../src/project-management/project-management.service';
import { calculateExamResult } from '../src/examination/examination.service';

function mockContext(permissions: string[]) {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ user: { permissions } }),
    }),
  } as any;
}

describe('Sahyadri ERP Core Business Rules', () => {
  it('enforces explicit permission guard (allows when granted, refuses when missing)', () => {
    const reflector = {
      getAllAndOverride: () => ['PROJ_MARKS_ENTER'],
    } as unknown as Reflector;
    const guard = new PermissionsGuard(reflector);

    expect(guard.canActivate(mockContext(['PROJ_MARKS_ENTER']))).toBe(true);
    expect(() => guard.canActivate(mockContext(['PROJ_VIEW']))).toThrow(ForbiddenException);
  });

  it('detects duplicate/similar project topics accurately', () => {
    const high = computeTopicSimilarity(
      'AI Campus Energy Optimizer IoT',
      'AI Campus Energy Optimizer using IoT',
    );
    const low = computeTopicSimilarity(
      'Smart Library Seat Tracker',
      'Blockchain Supply Chain Ledger',
    );
    expect(high).toBeGreaterThan(60);
    expect(low).toBeLessThan(20);
  });

  it('calculates exam result with CEIL rounding (157 / 2 = 78.5 -> 79, PASS)', () => {
    const res = calculateExamResult(
      {
        stageMarks: 40,
        publicationMarks: 17,
        intReportMarks: 25,
        extReportMarks: 25,
        intVivaMarks: 25,
        extVivaMarks: 25,
      },
      { divisor: 2, rounding: 'CEIL', passingThreshold: 50 },
    );
    expect(res.rawTotal).toBe(157);
    expect(res.finalScore).toBe(79);
    expect(res.status).toBe('PASS');
  });

  it('marks result FAIL when below threshold', () => {
    const res = calculateExamResult(
      {
        stageMarks: 20,
        publicationMarks: 0,
        intReportMarks: 15,
        extReportMarks: 15,
        intVivaMarks: 20,
        extVivaMarks: 20,
      },
      { divisor: 2, rounding: 'CEIL', passingThreshold: 50 },
    );
    expect(res.finalScore).toBe(45);
    expect(res.status).toBe('FAIL');
  });
});
