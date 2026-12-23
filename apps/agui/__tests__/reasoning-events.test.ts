// Jest provides these at run time. The repo has no @types/jest, and under pnpm
// '@jest/globals' is not resolvable from the app, so they are declared here.
declare const describe: (name: string, fn: () => void) => void;
declare const it: (name: string, fn: () => void) => void;
declare const expect: (value: unknown) => any;

import {
  conscienceStatus,
  availableDmas,
  conscienceChecks,
  hasLegacyEpistemicScores,
  idmaChip,
  idmaView,
  secondPassView,
  verdictTone,
  visibleStages,
} from '../lib/reasoning-events';

describe('dma_results', () => {
  it('offers three evaluators on agent 2.x', () => {
    expect(availableDmas({ csdma: {}, dsdma: {}, pdma: {} }).map(d => d.key)).toEqual(['csdma', 'dsdma', 'pdma']);
  });
  it('offers only the ethical evaluator on agent 3.0', () => {
    expect(availableDmas({ pdma: { reasoning: 'x' }, pdma_prompt: null }).map(d => d.key)).toEqual(['pdma']);
  });
  it('offers nothing for an empty event', () => {
    expect(availableDmas(undefined)).toEqual([]);
  });
});

describe('idma_result', () => {
  it('reads the 3.0 rule outcome', () => {
    const data = { rule_outcome: 'decline', rule_requirements: ['name the rule'], change_standing: 'stated', missing: ['a signed grant'], fragility_flag: null };
    const view = idmaView(data);
    expect(view.hasRuleReading).toBe(true);
    expect(view.fragile).toBeNull();
    expect(view.missing).toEqual(['a signed grant']);
    expect(idmaChip(data)).toMatchObject({ label: 'ID decline', tone: 'bad' });
  });
  it('warns when the rules allow the act but something is missing', () => {
    expect(idmaChip({ rule_outcome: 'act', missing: ['proof'] }).tone).toBe('warn');
    expect(idmaChip({ rule_outcome: 'act', missing: [] }).tone).toBe('good');
  });
  it('reads the 2.x fragility flag under each of its names', () => {
    expect(idmaView({ fragility_flag: true }).fragile).toBe(true);
    expect(idmaView({ reasoning_is_fragile: false }).fragile).toBe(false);
    expect(idmaChip({ is_fragile: true, fragility_reason: 'one source' })).toMatchObject({ label: 'ID⚠', tone: 'warn' });
    expect(idmaView({ fragility_flag: true }).hasRuleReading).toBe(false);
  });
  it('claims nothing when neither shape is present', () => {
    expect(idmaChip({})).toMatchObject({ label: 'ID', tone: 'neutral' });
  });
});

describe('second pass', () => {
  it('hides the legacy tool event once the generic one arrived', () => {
    const both = new Set(['aspdma_result', 'tsaspdma_result', 'verb_second_pass_result']);
    expect(visibleStages(both)).toContain('verb_second_pass_result');
    expect(visibleStages(both)).not.toContain('tsaspdma_result');
  });
  it('shows the legacy tool event on agent 2.x and neither when no second pass ran', () => {
    expect(visibleStages(new Set(['tsaspdma_result']))).toContain('tsaspdma_result');
    const none = visibleStages(new Set(['aspdma_result']));
    expect(none).not.toContain('tsaspdma_result');
    expect(none).not.toContain('verb_second_pass_result');
    expect(none).toContain('conscience_result');
  });
  it('reads a 3.0 defer second pass', () => {
    const view = secondPassView({ verb: 'DEFER', original_action: 'defer', final_action: 'speak', final_reasoning: 'can answer', refused_without_wa_approval: false });
    expect(view).toMatchObject({ verb: 'DEFER', changed: true, finalAction: 'speak', reasoning: 'can answer' });
  });
  it('reads a 2.x tool event', () => {
    const view = secondPassView({ original_tool_name: 'search', final_action: 'tool', final_tool_name: 'search', tsaspdma_rationale: 'ok' });
    expect(view).toMatchObject({ verb: 'TOOL', changed: false, toolName: 'search', reasoning: 'ok' });
  });
});

describe('conscience_result', () => {
  it('reads 3.0 shard outcomes', () => {
    const checks = conscienceChecks({ shard_outcomes: [
      { shard: 'IRIS-V', slot: 'voice', verdict: 'pass', quote: '', reason: '', remedy: 'redraft' },
      { shard: 'IRIS-G', slot: 'rule', verdict: 'fail', quote: 'q', reason: 'r', remedy: 'defer', rule_id: 'R-7' },
    ] });
    expect(checks).toHaveLength(2);
    expect(checks[1]).toMatchObject({ shard: 'IRIS-G', slot: 'rule', verdict: 'fail', ruleId: 'R-7', remedy: 'defer' });
  });
  it('falls back to the per-check objects', () => {
    const checks = conscienceChecks({
      voice_check: { voice_verdict: 'pass', voice_quote: '', voice_reason: '', voice_remedy: 'redraft', integrity_verdict: 'outside_view' },
      fidelity_check: { draft_declines: false, answers_verdict: 'fail', answers_reason: 'off topic' },
      governance_rule_checks: [{ rule_id: 'R-1', result: { rule_applies: true, rule_verdict: 'pass' } }],
    });
    expect(checks.map(c => `${c.shard}/${c.slot}/${c.verdict}`)).toEqual([
      'IRIS-V/voice/pass', 'IRIS-V/integrity/outside_view', 'IRIS-G/rule/pass', 'IRIS-F/answers/fail',
    ]);
    expect(checks[2].ruleId).toBe('R-1');
  });
  it('has no checks and keeps the scores on agent 2.x', () => {
    const legacy = { conscience_passed: true, epistemic_data: { entropy_level: 0.1, coherence_level: 0.9, uncertainty_acknowledged: true, reasoning_transparency: 1 } };
    expect(conscienceChecks(legacy)).toEqual([]);
    expect(hasLegacyEpistemicScores(legacy)).toBe(true);
    expect(hasLegacyEpistemicScores({ epistemic_data: { uncertainty_acknowledged: true, reasoning_transparency: 1 } })).toBe(false);
  });
  it('treats an unknown verdict as a failure, never as a pass', () => {
    expect(verdictTone('pass')).toBe('good');
    expect(verdictTone('fail')).toBe('bad');
    expect(verdictTone('outside_view')).toBe('neutral');
    expect(verdictTone('something_new')).toBe('bad');
  });
});

describe('conscienceStatus', () => {
  it('follows what the agent says about skipped checks', () => {
    expect(conscienceStatus({ conscience_passed: true, ethical_faculties_skipped: false }, 'defer')).toBe('PASSED');
    expect(conscienceStatus({ conscience_passed: true, ethical_faculties_skipped: true }, 'observe')).toBe('EXEMPT');
  });
  it('uses the action list only when the agent does not say', () => {
    expect(conscienceStatus({ conscience_passed: true }, 'HandlerActionType.DEFER')).toBe('EXEMPT');
    expect(conscienceStatus({ conscience_passed: true }, 'speak')).toBe('PASSED');
  });
  it('never shows a failure as exempt', () => {
    expect(conscienceStatus({ conscience_passed: false, ethical_faculties_skipped: true }, 'defer')).toBe('FAILED');
    expect(conscienceStatus({}, 'observe')).toBe('FAILED');
  });
});
