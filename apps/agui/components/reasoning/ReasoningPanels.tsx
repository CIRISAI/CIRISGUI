'use client';

import React from 'react';
import {
  CheckOutcome,
  Tone,
  conscienceChecks,
  idmaView,
  secondPassView,
  shardLabel,
  verdictTone,
} from '../../lib/reasoning-events';

const TONE_BOX: Record<Tone, string> = {
  good: 'bg-green-50 border-green-200 text-green-900',
  warn: 'bg-yellow-50 border-yellow-300 text-yellow-900',
  bad: 'bg-red-50 border-red-200 text-red-900',
  neutral: 'bg-gray-50 border-gray-300 text-gray-700',
};

export const TONE_CHIP: Record<Tone, string> = {
  good: 'bg-green-100 text-green-800',
  warn: 'bg-yellow-100 text-yellow-800',
  bad: 'bg-red-100 text-red-800',
  neutral: 'bg-gray-100 text-gray-700',
};

const List: React.FC<{ title: string; items: string[] }> = ({ title, items }) =>
  items.length === 0 ? null : (
    <div>
      <div className="text-xs font-medium text-gray-600">{title}</div>
      <ul className="list-disc ml-5 text-sm text-gray-800">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </div>
  );

/** Agent 3.0 idma_result: what the signed rules give this request. Renders nothing on 2.x. */
export const IdmaRulePanel: React.FC<{ data: any }> = ({ data }) => {
  const view = idmaView(data);
  if (!view.hasRuleReading) return null;
  const outcome = (view.ruleOutcome || 'none').toLowerCase();
  const tone: Tone = outcome === 'decline' ? 'bad' : view.missing.length > 0 ? 'warn' : outcome === 'act' ? 'good' : 'neutral';
  return (
    <div className="space-y-2">
      <div className={`border rounded-lg p-3 ${TONE_BOX[tone]}`}>
        <div className="text-xs font-medium opacity-80">Signed rules give this request</div>
        <div className="font-bold text-lg">{outcome.toUpperCase()}</div>
        {view.changeStanding && <div className="text-sm mt-1">Requested change: {view.changeStanding}</div>}
      </div>
      <List title="The reply or act must carry or leave out" items={view.ruleRequirements} />
      <List title="Missing for this request" items={view.missing} />
    </div>
  );
};

const groupByShard = (checks: CheckOutcome[]): Array<[string, CheckOutcome[]]> => {
  const groups = new Map<string, CheckOutcome[]>();
  checks.forEach(check => groups.set(check.shard, [...(groups.get(check.shard) || []), check]));
  return Array.from(groups.entries());
};

/** Agent 3.0 conscience_result: the voice, governance and fidelity checks. Renders nothing on 2.x. */
export const ConscienceChecksPanel: React.FC<{ data: any }> = ({ data }) => {
  const checks = conscienceChecks(data);
  if (checks.length === 0) return null;
  return (
    <div>
      <div className="text-blue-600 font-semibold mb-2">Checks:</div>
      <div className="space-y-2">
        {groupByShard(checks).map(([shard, rows]) => (
          <div key={shard} className="border border-gray-200 rounded-lg p-2 bg-white">
            <div className="text-xs font-bold text-gray-700 mb-1">
              {shardLabel(shard)} <span className="font-normal text-gray-400">({shard})</span>
            </div>
            <div className="space-y-1">
              {rows.map((row, i) => {
                const tone = verdictTone(row.verdict);
                return (
                  <div key={`${row.slot}-${row.ruleId || i}`} className="text-xs">
                    <span className={`px-1.5 py-0.5 rounded font-bold mr-2 ${TONE_CHIP[tone]}`}>
                      {(row.verdict || 'n/a').replace(/_/g, ' ').toUpperCase()}
                    </span>
                    <span className="font-medium text-gray-800">{row.slot}</span>
                    {row.ruleId && <span className="text-gray-500 ml-1">[{row.ruleId}]</span>}
                    {row.reason && <div className="text-gray-700 ml-1 mt-0.5">{row.reason}</div>}
                    {row.quote && <div className="text-gray-500 italic ml-1">“{row.quote}”</div>}
                    {tone === 'bad' && row.remedy && <div className="text-gray-600 ml-1">Remedy: {row.remedy}</div>}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/** verb_second_pass_result (3.0), also used for the 2.x tool-only event. */
export const SecondPassPanel: React.FC<{ data: any }> = ({ data }) => {
  const view = secondPassView(data);
  const tone: Tone = view.refusedWithoutApproval ? 'bad' : view.changed ? 'warn' : 'good';
  return (
    <div className={`border rounded-lg p-3 ${TONE_BOX[tone]}`}>
      <div className="text-xs font-medium opacity-80">Second pass on {view.verb || 'the chosen action'}</div>
      <div className="font-bold text-lg">
        {view.changed ? `${view.originalAction.toUpperCase()} → ${view.finalAction.toUpperCase()}` : `${view.finalAction.toUpperCase()} confirmed`}
      </div>
      {view.toolName && <div className="text-sm mt-1">Tool: {view.toolName}</div>}
      {view.refusedWithoutApproval && <div className="text-sm mt-1">Refused: needs a Wise Authority's approval</div>}
      {view.reasoning && <div className="text-sm mt-1 opacity-90">{view.reasoning}</div>}
    </div>
  );
};
