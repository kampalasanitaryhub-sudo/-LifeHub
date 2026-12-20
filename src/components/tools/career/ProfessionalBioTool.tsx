import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  FileText,
  FolderOpen,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import type {
  BioPerspective,
  BioPlatform,
  BioTone,
  GeneratedBioSet,
  ProfessionalBioInput,
  SavedBioRecord,
} from '../../../types/career';
import { generateProfessionalBios } from '../../../utils/careerEngines';
import {
  copyCareerText,
  downloadCareerPdf,
  downloadCareerText,
  packCareerEnvelope,
  sanitizeCareerId,
  unpackCareerRecords,
} from '../../../utils/careerStorage';
import { consumePendingCareerItemLaunch } from '../../../utils/workspaceStorage';

const EMPTY_INPUT: ProfessionalBioInput = {
  fullName: '',
  profession: '',
  organization: '',
  experienceYears: '',
  qualifications: '',
  skills: '',
  achievements: '',
  focusGoal: '',
  platform: 'linkedin',
  perspective: 'first',
  tone: 'formal',
};

const SAMPLE_INPUT: ProfessionalBioInput = {
  fullName: 'Dr. Nathan Byaruhanga',
  profession: 'Health Systems & Operations Consultant',
  organization: 'Horizon Care Advisory',
  experienceYears: '8+ years of experience',
  qualifications: 'an MPH in Health Policy & Management',
  skills: 'Program Strategy, Data Governance, Clinical Workflow Design, Stakeholder Training',
  achievements:
    'led digital patient-intake rollouts across 22 clinics; published operational benchmarks for regional clinics',
  focusGoal: 'helping healthcare organizations deliver faster, reliable care',
  platform: 'linkedin',
  perspective: 'first',
  tone: 'authoritative',
};

export const ProfessionalBioTool: React.FC = () => {
  const { careerItems, saveCareerItem, deleteCareerItem, user } = useWorkspace();

  const [input, setInput] = useState<ProfessionalBioInput>(SAMPLE_INPUT);
  const [bios, setBios] = useState<GeneratedBioSet>(() => generateProfessionalBios(SAMPLE_INPUT));
  const [activeId, setActiveId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'short' | 'medium' | 'long' | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const savedBios = useMemo<SavedBioRecord[]>(
    () =>
      unpackCareerRecords<SavedBioRecord>(careerItems, 'bio', (parsed, env) => ({
        id: env.id,
        title: String(parsed.title || env.title || 'Saved Bio'),
        input: { ...EMPTY_INPUT, ...(parsed.input || {}) },
        bios: {
          short: String(parsed.bios?.short || ''),
          medium: String(parsed.bios?.medium || ''),
          long: String(parsed.bios?.long || ''),
        },
        createdAt: env.createdAt,
        updatedAt: env.updatedAt,
      })),
    [careerItems]
  );

  const pendingLaunchIdRef = useRef<string | null>(consumePendingCareerItemLaunch('bio'));
  useEffect(() => {
    const targetId = pendingLaunchIdRef.current;
    if (!targetId) return;
    const match = savedBios.find((b) => b.id === targetId);
    if (!match) return;
    pendingLaunchIdRef.current = null;
    setInput(match.input);
    setBios(match.bios);
    setActiveId(match.id);
    setStatusMsg(`Loaded "${match.title}" from Workspace.`);
  }, [savedBios]);

  const regenerate = (next: ProfessionalBioInput) => {
    setInput(next);
    setBios(generateProfessionalBios(next));
  };

  const handleSave = async () => {
    const id = sanitizeCareerId(
      activeId || `bio_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      'bio'
    );
    const title = [input.fullName.trim() || 'Professional Bio', input.platform.toUpperCase()]
      .filter(Boolean)
      .join(' — ');
    const record: SavedBioRecord = {
      id,
      title,
      input,
      bios,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    const saved = await saveCareerItem(
      packCareerEnvelope({
        id,
        toolType: 'bio',
        title,
        status: `${input.platform}/${input.tone}`,
        progress: 100,
        payload: record,
      })
    );
    setActiveId(saved.id);
    setStatusMsg(
      user && user.emailVerified ? `Saved "${title}" to cloud.` : `Saved "${title}" locally.`
    );
  };

  const exportCombinedText = () =>
    [
      `PROFESSIONAL BIO SUITE — ${input.fullName || 'Profile'}`,
      `Target Platform: ${input.platform.toUpperCase()} | Perspective: ${input.perspective} | Tone: ${input.tone}`,
      '==================================================',
      '',
      'SHORT BIO:',
      bios.short,
      '',
      'MEDIUM BIO:',
      bios.medium,
      '',
      'LONG BIO:',
      bios.long,
    ].join('\n');

  const handleCopy = async (key: 'short' | 'medium' | 'long') => {
    if (await copyCareerText(bios[key])) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left: Input Controls */}
        <div className="lg:col-span-5 space-y-4 no-print">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Profile &amp; Audience Settings
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    regenerate(SAMPLE_INPUT);
                    setActiveId(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium hover:border-blue-500"
                >
                  <Sparkles className="h-3 w-3 text-blue-500" /> Sample
                </button>
                <button
                  type="button"
                  onClick={() => {
                    regenerate(EMPTY_INPUT);
                    setActiveId(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium hover:text-rose-600"
                >
                  <RotateCcw className="h-3 w-3" /> Clear
                </button>
              </div>
            </div>

            <div>
              <span className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                Target Platform
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(
                  [
                    { id: 'linkedin', label: 'LinkedIn' },
                    { id: 'website', label: 'Website' },
                    { id: 'cv', label: 'CV' },
                    { id: 'business', label: 'Business' },
                  ] as const
                ).map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => regenerate({ ...input, platform: pl.id as BioPlatform })}
                    className={`rounded-lg border py-1.5 text-xs font-semibold ${
                      input.platform === pl.id
                        ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {pl.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-semibold text-slate-500">Perspective</span>
                <select
                  value={input.perspective}
                  onChange={(e) =>
                    regenerate({ ...input, perspective: e.target.value as BioPerspective })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs font-medium"
                >
                  <option value="first">First Person (I / My)</option>
                  <option value="third-they">Third Person (They / Their)</option>
                  <option value="third-he">Third Person (He / His)</option>
                  <option value="third-she">Third Person (She / Her)</option>
                </select>
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-slate-500">Tone</span>
                <select
                  value={input.tone}
                  onChange={(e) => regenerate({ ...input, tone: e.target.value as BioTone })}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs font-medium"
                >
                  <option value="formal">Formal</option>
                  <option value="conversational">Conversational</option>
                  <option value="authoritative">Authoritative</option>
                </select>
              </label>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Your Factual Details
            </h3>
            <input
              type="text"
              value={input.fullName}
              onChange={(e) => regenerate({ ...input, fullName: e.target.value })}
              placeholder="Full Name *"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
            />
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={input.profession}
                onChange={(e) => regenerate({ ...input, profession: e.target.value })}
                placeholder="Profession / Role *"
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={input.organization}
                onChange={(e) => regenerate({ ...input, organization: e.target.value })}
                placeholder="Organization (optional)"
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              />
            </div>
            <input
              type="text"
              value={input.experienceYears}
              onChange={(e) => regenerate({ ...input, experienceYears: e.target.value })}
              placeholder="Experience duration (e.g. 6 years of experience)"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={input.qualifications}
              onChange={(e) => regenerate({ ...input, qualifications: e.target.value })}
              placeholder="Qualifications or credentials (only real ones)"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={input.skills}
              onChange={(e) => regenerate({ ...input, skills: e.target.value })}
              placeholder="Skills & specialties (comma-separated)"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
            />
            <textarea
              rows={2}
              value={input.achievements}
              onChange={(e) => regenerate({ ...input, achievements: e.target.value })}
              placeholder="Real achievements (separate with semicolons or new lines)"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={input.focusGoal}
              onChange={(e) => regenerate({ ...input, focusGoal: e.target.value })}
              placeholder="Current focus or career goal"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
            />
          </div>
        </div>

        {/* Right: Short, Medium & Long Editable Outputs */}
        <div className="lg:col-span-7 space-y-4">
          <div className="no-print flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition"
            >
              <Save className="h-3.5 w-3.5" /> {activeId ? 'Update Saved Bios' : 'Save Bio Set'}
            </button>
            <button
              type="button"
              onClick={() =>
                downloadCareerPdf(
                  `Professional Bios — ${input.fullName || 'Profile'}`,
                  exportCombinedText(),
                  `${(input.fullName || 'professional-bio').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`,
                  `Tailored for ${input.platform.toUpperCase()} (${input.tone} tone)`
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-xs font-semibold hover:border-blue-500 transition"
            >
              <Download className="h-3.5 w-3.5" /> PDF
            </button>
            <button
              type="button"
              onClick={() =>
                downloadCareerText(
                  exportCombinedText(),
                  `${(input.fullName || 'professional-bio').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-xs font-semibold hover:border-blue-500 transition"
            >
              <FileText className="h-3.5 w-3.5" /> .TXT
            </button>
          </div>

          {statusMsg && (
            <div className="no-print flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          {(
            [
              {
                key: 'short',
                label: 'Short Bio',
                hint: 'Ideal for speaker intros, LinkedIn headline cards & quick profiles',
                rows: 3,
              },
              {
                key: 'medium',
                label: 'Medium Bio',
                hint: 'Ideal for LinkedIn About summary, portfolio pages & business directories',
                rows: 5,
              },
              {
                key: 'long',
                label: 'Long Bio',
                hint: 'Detailed multi-paragraph biography for websites, CVs & press kits',
                rows: 8,
              },
            ] as const
          ).map((block) => {
            const val = bios[block.key];
            const words = val.trim() ? val.trim().split(/\s+/).length : 0;
            return (
              <div
                key={block.key}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {block.label}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{block.hint}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                      {words} words · {val.length} chars
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(block.key)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold hover:border-blue-500"
                    >
                      <Copy className="h-3 w-3" />
                      {copiedKey === block.key ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
                <textarea
                  rows={block.rows}
                  value={val}
                  onChange={(e) => setBios((prev) => ({ ...prev, [block.key]: e.target.value }))}
                  aria-label={block.label}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-3 text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            );
          })}

          {/* Saved Bios */}
          <div className="no-print rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              <FolderOpen className="h-4 w-4 text-blue-500" />
              <span>Saved Bios ({savedBios.length})</span>
            </div>
            {savedBios.length === 0 ? (
              <p className="text-xs text-slate-500">
                Save generated bio suites to keep separate versions for LinkedIn, CVs, and websites.
              </p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {savedBios.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${
                      activeId === item.id
                        ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setInput(item.input);
                        setBios(item.bios);
                        setActiveId(item.id);
                        setStatusMsg(`Loaded "${item.title}".`);
                      }}
                      className="text-left min-w-0 flex-1"
                    >
                      <div className="text-xs font-bold truncate">{item.title}</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {item.input.tone} · {item.input.perspective}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        deleteCareerItem(item.id);
                        if (activeId === item.id) setActiveId(null);
                      }}
                      aria-label={`Delete ${item.title}`}
                      className="p-1.5 text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
