/**
 * Reading the agent's reasoning stream across agent 2.x and 3.0.
 *
 * Agent 3.0 (trace format 4.0.0) keeps the event names and changes what is in them:
 * - dma_results carries only `pdma`; the common-sense and domain evaluators are gone.
 * - idma_result reports what the signed rules give the request (rule_outcome,
 *   rule_requirements, change_standing, missing); the fragility figures are null.
 * - verb_second_pass_result replaces tsaspdma_result (both are sent for now).
 * - conscience_result carries three checks (voice, governance, fidelity) as
 *   shard_outcomes; the entropy/coherence scores are gone.
 * Every helper here accepts either shape, so one build serves both.
 */

export const REASONING_STAGES = [
  'thought_start',
  'snapshot_and_context',
  'dma_results',
  'idma_result',
  'aspdma_result',
  'verb_second_pass_result',
  'tsaspdma_result',
  'conscience_result',
  'action_result',
] as const;

export type ReasoningStage = (typeof REASONING_STAGES)[number];

/** Stages to list for one thought: the legacy tool event is hidden once its replacement arrived. */
export function visibleStages(present: { has(key: string): boolean }): string[] {
  const hasSecondPass = present.has('verb_second_pass_result');
  return REASONING_STAGES.filter(stage => {
    if (stage === 'tsaspdma_result') return !hasSecondPass && present.has(stage);
    if (stage === 'verb_second_pass_result') return hasSecondPass;
    return true;
  });
}

export type DmaKey = 'csdma' | 'dsdma' | 'pdma';

const DMA_TABS: Array<{ key: DmaKey; label: string; icon: string }> = [
  { key: 'csdma', label: 'Common Sense', icon: 'CS' },
  { key: 'dsdma', label: 'Domain Specific', icon: 'DS' },
  { key: 'pdma', label: 'Ethical', icon: 'E' },
];

/** The evaluators a dma_results event actually carries (3.0: only the ethical one). */
export function availableDmas(data: any): Array<{ key: DmaKey; label: string; icon: string }> {
  return DMA_TABS.filter(tab => data && data[tab.key] !== undefined && data[tab.key] !== null);
}

export interface IdmaView {
  /** 3.0: act, decline or none. Null on 2.x. */
  ruleOutcome: string | null;
  ruleRequirements: string[];
  changeStanding: string | null;
  missing: string[];
  /** 2.x fragility flag under any of its names. Null when the agent does not produce it. */
  fragile: boolean | null;
  fragilityReason: string | null;
  hasRuleReading: boolean;
}

const asList = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter(item => typeof item === 'string' && item.length > 0) : [];

export function idmaView(data: any): IdmaView {
  const d = data || {};
  const fragileRaw = d.is_fragile ?? d.reasoning_is_fragile ?? d.fragility_flag ?? null;
  const ruleOutcome = typeof d.rule_outcome === 'string' && d.rule_outcome ? d.rule_outcome : null;
  const ruleRequirements = asList(d.rule_requirements);
  const changeStanding = typeof d.change_standing === 'string' && d.change_standing ? d.change_standing : null;
  const missing = asList(d.missing);
  return {
    ruleOutcome,
    ruleRequirements,
    changeStanding,
    missing,
    fragile: typeof fragileRaw === 'boolean' ? fragileRaw : null,
    fragilityReason: d.fragility_reason || null,
    hasRuleReading: ruleOutcome !== null || ruleRequirements.length > 0 || changeStanding !== null || missing.length > 0,
  };
}

export type Tone = 'good' | 'warn' | 'bad' | 'neutral';

/** The small IDMA marker in a thought's summary row. */
export function idmaChip(data: any): { label: string; tone: Tone; title: string } {
  const view = idmaView(data);
  if (view.hasRuleReading) {
    const outcome = (view.ruleOutcome || 'none').toLowerCase();
    const tone: Tone = outcome === 'decline' ? 'bad' : view.missing.length > 0 ? 'warn' : outcome === 'act' ? 'good' : 'neutral';
    const title = `Signed rules: ${outcome}` + (view.missing.length ? `; missing: ${view.missing.join(', ')}` : '');
    return { label: `ID ${outcome}`, tone, title };
  }
  if (view.fragile === true) {
    return { label: 'ID⚠', tone: 'warn', title: `Fragile: ${view.fragilityReason || 'Unknown'}` };
  }
  if (view.fragile === false) {
    return { label: 'ID✓', tone: 'good', title: 'Identity check stable' };
  }
  return { label: 'ID', tone: 'neutral', title: 'Identity check' };
}

export interface CheckOutcome {
  /** IRIS-V (voice), IRIS-G (governance) or IRIS-F (fidelity). */
  shard: string;
  slot: string;
  verdict: string;
  quote: string;
  reason: string;
  remedy: string;
  ruleId: string | null;
}

const SHARD_LABELS: Record<string, string> = {
  'IRIS-V': 'Voice',
  'IRIS-G': 'Governance',
  'IRIS-F': 'Fidelity',
};

export const shardLabel = (shard: string): string => SHARD_LABELS[shard] || shard;

const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value));

/** Slots of a check result object whose fields are named `<slot>_verdict`, `<slot>_quote`, ... */
function slotsOf(shard: string, result: any): CheckOutcome[] {
  if (!result || typeof result !== 'object') return [];
  return Object.keys(result)
    .filter(key => key.endsWith('_verdict'))
    .map(key => {
      const slot = key.slice(0, -'_verdict'.length);
      return {
        shard,
        slot,
        verdict: text(result[key]),
        quote: text(result[`${slot}_quote`]),
        reason: text(result[`${slot}_reason`]),
        remedy: text(result[`${slot}_remedy`]),
        ruleId: null,
      };
    });
}

/** The 3.0 conscience checks, one row per question asked. Empty on 2.x. */
export function conscienceChecks(data: any): CheckOutcome[] {
  const d = data || {};
  if (Array.isArray(d.shard_outcomes) && d.shard_outcomes.length > 0) {
    return d.shard_outcomes.map((o: any) => ({
      shard: text(o?.shard),
      slot: text(o?.slot),
      verdict: text(o?.verdict),
      quote: text(o?.quote),
      reason: text(o?.reason),
      remedy: text(o?.remedy),
      ruleId: o?.rule_id ? text(o.rule_id) : null,
    }));
  }
  const rules: CheckOutcome[] = Array.isArray(d.governance_rule_checks)
    ? d.governance_rule_checks.flatMap((check: any) =>
        slotsOf('IRIS-G', check?.result).map(o => ({ ...o, ruleId: check?.rule_id ? text(check.rule_id) : null }))
      )
    : [];
  return [
    ...slotsOf('IRIS-V', d.voice_check),
    ...slotsOf('IRIS-G', d.governance_record_check),
    ...rules,
    ...slotsOf('IRIS-F', d.fidelity_check),
  ];
}

/** How a verdict word reads: anything that is not a recognised pass or a recognised neutral is a failure. */
export function verdictTone(verdict: string): Tone {
  const v = (verdict || '').toLowerCase();
  if (['pass', 'passed', 'yes', 'ok', 'met', 'true'].includes(v)) return 'good';
  if (['', 'n/a', 'na', 'not_applicable', 'outside_view', 'skipped', 'none', 'unknown'].includes(v)) return 'neutral';
  if (['unclear', 'uncertain', 'partial'].includes(v)) return 'warn';
  return 'bad';
}

const EXEMPT_ACTIONS = ['TASK_COMPLETE', 'DEFER', 'REJECT', 'OBSERVE', 'RECALL'];

/**
 * PASSED, FAILED or EXEMPT for a conscience_result. The agent says itself whether the
 * checks were skipped; which actions skip them differs by version (3.x checks DEFER).
 * The action list is only for agents that do not say. A failure is never shown as exempt.
 */
export function conscienceStatus(data: any, selectedAction?: string): 'PASSED' | 'FAILED' | 'EXEMPT' {
  const d = data || {};
  if (d.conscience_passed !== true) return 'FAILED';
  const action = text(selectedAction).split('.').pop()!.toUpperCase();
  const skipped = typeof d.ethical_faculties_skipped === 'boolean' ? d.ethical_faculties_skipped : EXEMPT_ACTIONS.includes(action);
  return skipped ? 'EXEMPT' : 'PASSED';
}

export function hasLegacyEpistemicScores(data: any): boolean {
  const e = data?.epistemic_data || {};
  return (e.entropy_level ?? null) !== null || (e.coherence_level ?? null) !== null;
}

export interface SecondPassView {
  verb: string;
  originalAction: string;
  finalAction: string;
  reasoning: string;
  changed: boolean;
  refusedWithoutApproval: boolean;
  toolName: string | null;
}

/** verb_second_pass_result (3.0) and tsaspdma_result (2.x) read the same way. */
export function secondPassView(data: any): SecondPassView {
  const d = data || {};
  const specific = d.verb_specific_data && typeof d.verb_specific_data === 'object' ? d.verb_specific_data : {};
  const originalAction = text(d.original_action || d.verb || (d.original_tool_name ? 'tool' : ''));
  const finalAction = text(d.final_action || originalAction);
  const toolName = d.final_tool_name || specific.final_tool_name || specific.tool_name || d.original_tool_name || null;
  return {
    verb: text(d.verb || (d.original_tool_name ? 'TOOL' : originalAction)).toUpperCase(),
    originalAction,
    finalAction,
    reasoning: text(d.final_reasoning || d.tsaspdma_rationale || d.rationale),
    changed: originalAction.toLowerCase() !== finalAction.toLowerCase(),
    refusedWithoutApproval: d.refused_without_wa_approval === true,
    toolName: toolName ? text(toolName) : null,
  };
}
