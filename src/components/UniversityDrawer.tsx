import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardPaste,
  Columns2,
  Copy,
  ExternalLink,
  FileCheck2,
  MapPin,
  Plus,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import type {
  CourseItem,
  EntryStatus,
  Member,
  PastedResearchBlock,
  University,
  UniversityEntry,
} from '../types';
import { CURRENCIES, DEGREE_OPTIONS, STATUS_META } from '../lib/constants';
import { formatCoords, uid } from '../lib/utils';

interface UniversityDrawerProps {
  university: University;
  entries: UniversityEntry[];
  members: Member[];
  activeUserId: string;
  initialTabUserId?: string | null;
  onClose: () => void;
  onSaveEntry: (entry: UniversityEntry) => void;
  onJoinUniversity: (universityId: string) => void;
  onDeleteEntry: (entryId: string) => void;
  onCopyCourseToMine: (universityId: string, course: CourseItem) => void;
}

/** Turns raw pasted URLs into clickable links inside read-only view */
function LinkifiedText({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s]+)/g);
  return (
    <>
      {parts.map((part, idx) =>
        /^https?:\/\//i.test(part) ? (
          <a
            key={idx}
            href={part}
            target="_blank"
            rel="noreferrer"
            className="break-all text-blue-600 underline decoration-blue-300 hover:text-blue-800"
          >
            {part}
          </a>
        ) : (
          <span key={idx}>{part}</span>
        )
      )}
    </>
  );
}

export function UniversityDrawer({
  university,
  entries,
  members,
  activeUserId,
  initialTabUserId,
  onClose,
  onSaveEntry,
  onJoinUniversity,
  onDeleteEntry,
  onCopyCourseToMine,
}: UniversityDrawerProps) {
  const [tab, setTab] = useState<string>(() => {
    if (initialTabUserId && entries.some((e) => e.userId === initialTabUserId)) {
      return initialTabUserId;
    }
    if (entries.some((e) => e.userId === activeUserId)) return activeUserId;
    return entries[0]?.userId ?? activeUserId;
  });

  const [openSections, setOpenSections] = useState<{
    courses: boolean;
    exams: boolean;
    funding: boolean;
  }>({
    courses: true,
    exams: false,
    funding: false,
  });

  const [justCopiedId, setJustCopiedId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const bodyScrollRef = useRef<HTMLDivElement | null>(null);

  // Close box on Escape key
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    setConfirmDelete(false);
    if (initialTabUserId && entries.some((e) => e.userId === initialTabUserId)) {
      setTab(initialTabUserId);
    } else if (entries.some((e) => e.userId === activeUserId)) {
      setTab(activeUserId);
    } else if (entries[0]) {
      setTab(entries[0].userId);
    }
  }, [university.id, initialTabUserId, activeUserId, entries]);

  useEffect(() => {
    if (bodyScrollRef.current) {
      bodyScrollRef.current.scrollTop = 0;
    }
  }, [tab, university.id]);

  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const myEntry = entries.find((e) => e.userId === activeUserId);
  const selectedEntry = entries.find((e) => e.userId === tab);
  const isEditingMine = selectedEntry?.userId === activeUserId;
  const isCompareTab = tab === '__compare__' && entries.length >= 2;

  const updateEntry = (patch: Partial<UniversityEntry>) => {
    if (!selectedEntry || !isEditingMine) return;
    onSaveEntry({
      ...selectedEntry,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  };

  const updateCourse = (courseId: string, patch: Partial<CourseItem>) => {
    if (!selectedEntry) return;
    updateEntry({
      courses: selectedEntry.courses.map((c) => (c.id === courseId ? { ...c, ...patch } : c)),
    });
  };

  const addCourse = () => {
    if (!selectedEntry) return;
    updateEntry({
      courses: [
        ...selectedEntry.courses,
        {
          id: uid('course'),
          name: '',
          degree: 'MS / MSc',
          intake: '',
          duration: '',
          deadline: '',
          tuition: '',
          programUrl: '',
          notes: '',
        },
      ],
    });
    setOpenSections((s) => ({ ...s, courses: true }));
  };

  const removeCourse = (courseId: string) => {
    if (!selectedEntry) return;
    updateEntry({
      courses: selectedEntry.courses.filter((c) => c.id !== courseId),
    });
  };

  const addPastedBlock = () => {
    if (!selectedEntry) return;
    const next: PastedResearchBlock[] = [
      ...(selectedEntry.pastedBlocks ?? []),
      { id: uid('paste'), title: '', sourceUrl: '', content: '' },
    ];
    updateEntry({ pastedBlocks: next });
  };

  const updatePastedBlock = (blockId: string, patch: Partial<PastedResearchBlock>) => {
    if (!selectedEntry) return;
    updateEntry({
      pastedBlocks: (selectedEntry.pastedBlocks ?? []).map((b) =>
        b.id === blockId ? { ...b, ...patch } : b
      ),
    });
  };

  const removePastedBlock = (blockId: string) => {
    if (!selectedEntry) return;
    updateEntry({
      pastedBlocks: (selectedEntry.pastedBlocks ?? []).filter((b) => b.id !== blockId),
    });
  };

  const handleCopyCourse = (course: CourseItem) => {
    onCopyCourseToMine(university.id, course);
    setJustCopiedId(course.id);
    window.setTimeout(() => setJustCopiedId(null), 1600);
  };

  const toggleSection = (key: 'courses' | 'exams' | 'funding') => {
    setOpenSections((s) => ({ ...s, [key]: !s[key] }));
  };

  const activeMember = memberMap.get(activeUserId);

  return (
    <div
      className="fixed inset-0 z-[1150] flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      {/* Centered Floating Modal Box */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={university.name}
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-pop flex max-h-[86vh] w-full max-w-[680px] flex-col overflow-hidden rounded-2xl border-2 border-stone-900 bg-[#fffdf7] shadow-[8px_8px_0_0_#1c1917]"
      >
        {/* Clean Header */}
        <div className="border-b-2 border-stone-900 bg-[#ebe1ca] px-6 pt-5 pb-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-lg font-extrabold leading-tight text-slate-900">
                {university.name}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1 font-medium">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  {[university.city, university.country].filter(Boolean).join(', ') || university.address}
                </span>
                <span className="font-mono-code rounded bg-white/80 px-1.5 py-0.5 text-[10px] text-slate-500 ring-1 ring-slate-200/70">
                  {formatCoords(university.latitude, university.longitude)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
              title="Close (Esc)"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>

          {/* User Tabs */}
          <div className="slim-scroll mt-3.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {entries.map((entry) => {
              const m = memberMap.get(entry.userId);
              if (!m) return null;
              const active = tab === entry.userId;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    setTab(entry.userId);
                    setConfirmDelete(false);
                  }}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'border-transparent text-white shadow-sm'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                  style={
                    active
                      ? { backgroundColor: m.tokenColor }
                      : undefined
                  }
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${active ? 'ring-1 ring-white/80' : ''}`}
                    style={{ backgroundColor: active ? '#ffffff' : m.tokenColor }}
                  />
                  <span>{m.displayName}</span>
                  {entry.userId === activeUserId && (
                    <span className={`text-[10px] ${active ? 'text-white/80' : 'text-slate-400'}`}>
                      (Edit)
                    </span>
                  )}
                </button>
              );
            })}

            {entries.length >= 2 && (
              <button
                type="button"
                onClick={() => setTab('__compare__')}
                className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  isCompareTab
                    ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Columns2 className="h-3.5 w-3.5" />
                Compare
              </button>
            )}

            {!myEntry && (
              <button
                type="button"
                onClick={() => {
                  onJoinUniversity(university.id);
                  setTab(activeUserId);
                }}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-dashed border-indigo-300 bg-indigo-50/50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add {activeMember?.displayName}
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Box Body */}
        <div ref={bodyScrollRef} className="slim-scroll flex-1 overflow-y-auto px-6 py-5">
          {isCompareTab ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {entries.map((entry) => {
                const m = memberMap.get(entry.userId);
                if (!m) return null;
                const status = STATUS_META[entry.status];
                const blocks = entry.pastedBlocks ?? [];
                return (
                  <div
                    key={entry.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                    style={{ borderTopWidth: '3.5px', borderTopColor: m.tokenColor }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-bold text-slate-900">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: m.tokenColor }}
                        />
                        <span className="truncate text-xs">{m.displayName}</span>
                      </div>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${status.bg} ${status.text} ${status.border}`}
                      >
                        {status.label}
                      </span>
                    </div>

                    <div className="mt-3 space-y-3 text-xs">
                      {entry.extraNotes && (
                        <div>
                          <div className="text-[10px] font-bold tracking-wider text-sky-600 uppercase">
                            Research Notes
                          </div>
                          <p className="mt-1 whitespace-pre-wrap text-[11.5px] leading-relaxed text-slate-700">
                            <LinkifiedText text={entry.extraNotes} />
                          </p>
                        </div>
                      )}

                      {blocks.length > 0 && (
                        <div className="space-y-1.5">
                          {blocks.map((b) => (
                            <div key={b.id} className="rounded-xl bg-white p-2.5 ring-1 ring-slate-200/80">
                              {b.title && <div className="font-semibold text-slate-800">{b.title}</div>}
                              <p className="mt-0.5 whitespace-pre-wrap text-[11px] text-slate-600">
                                <LinkifiedText text={b.content} />
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      <div>
                        <div className="text-[10px] font-bold tracking-wider text-indigo-600 uppercase">
                          Courses ({entry.courses.filter((c) => c.name.trim()).length})
                        </div>
                        {entry.courses.filter((c) => c.name.trim()).length > 0 ? (
                          <ul className="mt-1 space-y-1.5">
                            {entry.courses
                              .filter((c) => c.name.trim())
                              .map((c) => (
                                <li key={c.id} className="rounded-xl bg-white px-2.5 py-2 ring-1 ring-indigo-100">
                                  <div className="font-semibold text-slate-800">{c.name}</div>
                                  <div className="text-[10.5px] text-slate-500">
                                    {[c.degree, c.intake, c.deadline && `Due ${c.deadline}`]
                                      .filter(Boolean)
                                      .join(' • ')}
                                  </div>
                                </li>
                              ))}
                          </ul>
                        ) : (
                          <p className="mt-0.5 text-slate-400 italic">None</p>
                        )}
                      </div>

                      <div>
                        <div className="text-[10px] font-bold tracking-wider text-emerald-600 uppercase">
                          Exams & Costs
                        </div>
                        <div className="mt-1 space-y-0.5 text-[11px] text-slate-700">
                          {entry.requirements.gpa && <div>GPA: {entry.requirements.gpa}</div>}
                          {entry.requirements.greGmat && <div>GRE/GMAT: {entry.requirements.greGmat}</div>}
                          {entry.requirements.englishTest && <div>English: {entry.requirements.englishTest}</div>}
                          {entry.funding.tuitionEstimate && (
                            <div className="font-medium text-emerald-800">
                              Tuition: {entry.funding.currency} {entry.funding.tuitionEstimate}
                            </div>
                          )}
                          {entry.funding.livingCostEstimate && (
                            <div>
                              Living: {entry.funding.currency} {entry.funding.livingCostEstimate}
                            </div>
                          )}
                          {entry.funding.scholarships && (
                            <div className="text-emerald-700">★ {entry.funding.scholarships}</div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : !selectedEntry ? (
            <div className="rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/40 p-6 text-center">
              <p className="text-sm font-semibold text-slate-700">No entry yet.</p>
              <button
                type="button"
                onClick={() => {
                  onJoinUniversity(university.id);
                  setTab(activeUserId);
                }}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Add research
              </button>
            </div>
          ) : isEditingMine ? (
            /* ================= EDITABLE MODE ================= */
            <div className="space-y-4">
              {/* Compact Status Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(STATUS_META) as EntryStatus[]).map((st) => {
                    const meta = STATUS_META[st];
                    const active = selectedEntry.status === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => updateEntry({ status: st })}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                          active
                            ? `${meta.bg} ${meta.text} ${meta.border} ring-2 ring-offset-1 ring-slate-200`
                            : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                        }`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${active ? meta.dot : 'bg-slate-300'}`} />
                        {meta.label}
                      </button>
                    );
                  })}
                </div>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                  Auto-saved
                </span>
              </div>

              {/* Clean Researched Info & Notes Pasteboard */}
              <section className="rounded-xl border-2 border-stone-900 bg-[#faf6eb] p-4 shadow-[3px_3px_0_0_#1c1917]">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-slate-800 uppercase">
                    <ClipboardPaste className="h-3.5 w-3.5 text-slate-500" />
                    Researched Info & Notes
                  </h3>
                  <button
                    type="button"
                    onClick={addPastedBlock}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-slate-800"
                  >
                    <Plus className="h-3 w-3" /> Add Section
                  </button>
                </div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  General Research & Pasted Excerpts
                </label>
                <textarea
                  rows={5}
                  value={selectedEntry.extraNotes}
                  onChange={(e) => updateEntry({ extraNotes: e.target.value })}
                  placeholder="Paste anything from your research pages here — program summaries, fees, faculty, deadlines, links..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-500/10"
                />

                {(selectedEntry.pastedBlocks ?? []).length > 0 && (
                  <div className="mt-3 space-y-2.5">
                    {(selectedEntry.pastedBlocks ?? []).map((block, idx) => {
                      const isFirst = idx === 0;
                      return (
                        <div
                          key={block.id}
                          className="rounded-xl border border-slate-200 bg-white p-3"
                        >
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <span className="text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                              Section #{idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => removePastedBlock(block.id)}
                              className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              title="Remove section"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <div className="space-y-2">
                            <Field
                              label="Section Heading"
                              value={block.title}
                              placeholder={isFirst ? 'e.g. Admission Page, Faculty, Visa' : undefined}
                              onChange={(v) => updatePastedBlock(block.id, { title: v })}
                            />
                            <Field
                              label="Source URL"
                              value={block.sourceUrl}
                              type="url"
                              onChange={(v) => updatePastedBlock(block.id, { sourceUrl: v })}
                            />
                            <TextAreaField
                              label="Pasted Content"
                              rows={3}
                              value={block.content}
                              onChange={(v) => updatePastedBlock(block.id, { content: v })}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* INDIGO: Courses (placeholders ONLY in Course #1, labels on ALL boxes!) */}
              <AccordionSection
                title={`Courses (${selectedEntry.courses.filter((c) => c.name.trim()).length})`}
                icon={<BookOpen className="h-3.5 w-3.5 text-indigo-600" />}
                open={openSections.courses}
                onToggle={() => toggleSection('courses')}
                tone="indigo"
                action={
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      addCourse();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[10.5px] font-semibold text-white hover:bg-slate-800"
                  >
                    <Plus className="h-3 w-3" /> Add
                  </button>
                }
              >
                <div className="space-y-3">
                  {selectedEntry.courses.length === 0 && (
                    <p className="text-xs text-slate-400 italic">No courses yet.</p>
                  )}
                  {selectedEntry.courses.map((course, idx) => {
                    const isFirst = idx === 0;
                    return (
                      <div
                        key={course.id}
                        className="rounded-xl border border-indigo-100 bg-white p-3.5 shadow-xs"
                      >
                        <div className="mb-2.5 flex items-center justify-between gap-2">
                          <span className="text-[10.5px] font-bold tracking-wider text-indigo-600 uppercase">
                            Course #{idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeCourse(course.id)}
                            className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Remove course"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="space-y-2.5">
                          {/* Placeholder ONLY on the first box of Course #1 */}
                          <Field
                            label="Course Name"
                            value={course.name}
                            placeholder={isFirst ? 'e.g. MSc Computer Science' : undefined}
                            onChange={(v) => updateCourse(course.id, { name: v })}
                          />
                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            <div>
                              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                                Degree Level
                              </label>
                              <select
                                value={course.degree}
                                onChange={(e) => updateCourse(course.id, { degree: e.target.value })}
                                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-slate-500 focus:outline-none"
                              >
                                {DEGREE_OPTIONS.map((d) => (
                                  <option key={d} value={d}>
                                    {d}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                                Course Status (map dot color)
                              </label>
                              <div className="relative flex items-center">
                                <span
                                  className="pointer-events-none absolute left-2.5 h-2.5 w-2.5 rounded-full"
                                  style={{
                                    backgroundColor:
                                      STATUS_META[course.status ?? selectedEntry.status].hex,
                                  }}
                                />
                                <select
                                  value={course.status ?? selectedEntry.status}
                                  onChange={(e) =>
                                    updateCourse(course.id, {
                                      status: e.target.value as EntryStatus,
                                    })
                                  }
                                  className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-2.5 pl-6.5 text-xs text-slate-800 focus:border-slate-500 focus:outline-none"
                                >
                                  {(Object.keys(STATUS_META) as EntryStatus[]).map((st) => (
                                    <option key={st} value={st}>
                                      {STATUS_META[st].label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          </div>
                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            <Field
                              label="Intake"
                              value={course.intake}
                              onChange={(v) => updateCourse(course.id, { intake: v })}
                            />
                            <Field
                              label="Duration"
                              value={course.duration}
                              onChange={(v) => updateCourse(course.id, { duration: v })}
                            />
                          </div>
                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            <Field
                              label="Tuition Fee"
                              value={course.tuition}
                              onChange={(v) => updateCourse(course.id, { tuition: v })}
                            />
                            <Field
                              label="Application Deadline"
                              value={course.deadline}
                              onChange={(v) => updateCourse(course.id, { deadline: v })}
                            />
                          </div>
                          <Field
                            label="Program URL"
                            value={course.programUrl}
                            type="url"
                            onChange={(v) => updateCourse(course.id, { programUrl: v })}
                          />
                          <Field
                            label="Course Notes"
                            value={course.notes}
                            onChange={(v) => updateCourse(course.id, { notes: v })}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </AccordionSection>

              {/* VIOLET: Exams & Eligibility (placeholder ONLY in GPA — the first box!) */}
              <AccordionSection
                title="Exams & Eligibility"
                icon={<FileCheck2 className="h-3.5 w-3.5 text-violet-600" />}
                open={openSections.exams}
                onToggle={() => toggleSection('exams')}
                tone="violet"
              >
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <Field
                    label="GPA Requirement"
                    value={selectedEntry.requirements.gpa}
                    placeholder="e.g. 3.6/4.0 or 8.5/10"
                    onChange={(v) =>
                      updateEntry({ requirements: { ...selectedEntry.requirements, gpa: v } })
                    }
                  />
                  <Field
                    label="GRE / GMAT"
                    value={selectedEntry.requirements.greGmat}
                    onChange={(v) =>
                      updateEntry({ requirements: { ...selectedEntry.requirements, greGmat: v } })
                    }
                  />
                  <Field
                    label="IELTS / TOEFL / Duolingo"
                    value={selectedEntry.requirements.englishTest}
                    onChange={(v) =>
                      updateEntry({ requirements: { ...selectedEntry.requirements, englishTest: v } })
                    }
                  />
                  <Field
                    label="LORs Required"
                    value={selectedEntry.requirements.lors}
                    onChange={(v) =>
                      updateEntry({ requirements: { ...selectedEntry.requirements, lors: v } })
                    }
                  />
                </div>
                <div className="mt-2.5 space-y-2.5">
                  <TextAreaField
                    label="SOP Notes"
                    rows={2}
                    value={selectedEntry.requirements.sopNotes}
                    onChange={(v) =>
                      updateEntry({ requirements: { ...selectedEntry.requirements, sopNotes: v } })
                    }
                  />
                  <Field
                    label="Other Eligibility / Documents"
                    value={selectedEntry.requirements.otherRequirements}
                    onChange={(v) =>
                      updateEntry({
                        requirements: { ...selectedEntry.requirements, otherRequirements: v },
                      })
                    }
                  />
                </div>
              </AccordionSection>

              {/* EMERALD: Scholarships, Funding & Living Costs */}
              <AccordionSection
                title="Scholarships, Funding & Living Costs"
                icon={<Wallet className="h-3.5 w-3.5 text-emerald-600" />}
                open={openSections.funding}
                onToggle={() => toggleSection('funding')}
                tone="emerald"
              >
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Currency
                    </label>
                    <select
                      value={selectedEntry.funding.currency}
                      onChange={(e) =>
                        updateEntry({ funding: { ...selectedEntry.funding, currency: e.target.value } })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none"
                    >
                      {CURRENCIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Field
                    label="Tuition Estimate"
                    value={selectedEntry.funding.tuitionEstimate}
                    placeholder="e.g. 28,000 / yr"
                    onChange={(v) =>
                      updateEntry({ funding: { ...selectedEntry.funding, tuitionEstimate: v } })
                    }
                  />
                  <Field
                    label="Living Cost Estimate"
                    value={selectedEntry.funding.livingCostEstimate}
                    onChange={(v) =>
                      updateEntry({ funding: { ...selectedEntry.funding, livingCostEstimate: v } })
                    }
                  />
                </div>
                <div className="mt-2.5 space-y-2.5">
                  <Field
                    label="Scholarships"
                    value={selectedEntry.funding.scholarships}
                    onChange={(v) =>
                      updateEntry({ funding: { ...selectedEntry.funding, scholarships: v } })
                    }
                  />
                  <TextAreaField
                    label="Funding Notes"
                    rows={2}
                    value={selectedEntry.funding.fundingNotes}
                    onChange={(v) =>
                      updateEntry({ funding: { ...selectedEntry.funding, fundingNotes: v } })
                    }
                  />
                </div>
              </AccordionSection>

              {/* Footer Actions */}
              <div className="flex items-center justify-between border-t border-slate-200 pt-3">
                <span className="text-[10.5px] text-slate-400">
                  Updated {new Date(selectedEntry.updatedAt).toLocaleString()}
                </span>
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove pin
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-slate-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteEntry(selectedEntry.id);
                        setConfirmDelete(false);
                      }}
                      className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                    >
                      Confirm
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* ================= READ-ONLY VIEW ================= */
            (() => {
              const owner = memberMap.get(selectedEntry.userId);
              const status = STATUS_META[selectedEntry.status];
              const blocks = selectedEntry.pastedBlocks ?? [];
              return (
                <div className="space-y-4">
                  <div
                    className="flex items-center justify-between rounded-2xl border p-3.5"
                    style={{
                      borderColor: `${owner?.tokenColor ?? '#64748b'}44`,
                      backgroundColor: `${owner?.tokenColor ?? '#64748b'}0F`,
                    }}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white shadow-sm"
                        style={{ backgroundColor: owner?.tokenColor }}
                      >
                        {owner?.initials}
                      </span>
                      <div className="text-sm font-bold text-slate-900">{owner?.displayName}</div>
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${status.bg} ${status.text} ${status.border}`}
                    >
                      {status.label}
                    </span>
                  </div>

                  {/* Researched Info & Notes */}
                  <section className="rounded-2xl border border-sky-200/80 bg-sky-50/40 p-4">
                    <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wide text-sky-900 uppercase">
                      <ClipboardPaste className="h-3.5 w-3.5 text-sky-600" />
                      Researched Info & Notes
                    </h3>
                    <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                      {selectedEntry.extraNotes ? (
                        <LinkifiedText text={selectedEntry.extraNotes} />
                      ) : (
                        <span className="text-slate-400 italic">No notes added yet.</span>
                      )}
                    </p>

                    {blocks.length > 0 && (
                      <div className="mt-3 space-y-2">
                        {blocks.map((b) => (
                          <div key={b.id} className="rounded-xl border border-sky-200/70 bg-white p-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-slate-800">
                                {b.title || 'Pasted Note'}
                              </span>
                              {b.sourceUrl && (
                                <a
                                  href={b.sourceUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-[10.5px] font-medium text-blue-600 hover:underline"
                                >
                                  Source <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                            </div>
                            <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                              <LinkifiedText text={b.content} />
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Courses */}
                  <section className="rounded-2xl border border-indigo-200/80 bg-indigo-50/30 p-4">
                    <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold tracking-wide text-indigo-900 uppercase">
                      <BookOpen className="h-3.5 w-3.5 text-indigo-600" />
                      Courses ({selectedEntry.courses.filter((c) => c.name.trim()).length})
                    </h3>
                    <div className="space-y-2">
                      {selectedEntry.courses.filter((c) => c.name.trim()).length === 0 ? (
                        <p className="text-xs text-slate-400 italic">No courses listed yet.</p>
                      ) : (
                        selectedEntry.courses
                          .filter((c) => c.name.trim())
                          .map((c) => (
                            <div
                              key={c.id}
                              className="rounded-xl border border-indigo-100 bg-white p-3"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="text-sm font-semibold text-slate-900">{c.name}</div>
                                  <div className="mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                                    {c.degree && <span>{c.degree}</span>}
                                    {c.intake && <span>• {c.intake}</span>}
                                    {c.duration && <span>• {c.duration}</span>}
                                    {c.deadline && <span>• Due {c.deadline}</span>}
                                    {c.tuition && <span>• {c.tuition}</span>}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleCopyCourse(c)}
                                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-[10.5px] font-semibold text-indigo-700 hover:bg-indigo-100"
                                >
                                  {justCopiedId === c.id ? (
                                    <>
                                      <Check className="h-3 w-3 text-emerald-600" /> Copied
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3 w-3" /> Copy
                                    </>
                                  )}
                                </button>
                              </div>
                              {c.notes && <p className="mt-1.5 text-xs text-slate-600">{c.notes}</p>}
                              {c.programUrl && (
                                <a
                                  href={c.programUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:underline"
                                >
                                  Program page <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                            </div>
                          ))
                      )}
                    </div>
                  </section>

                  {/* Exams & Eligibility */}
                  <section className="rounded-2xl border border-violet-200/80 bg-violet-50/35 p-4">
                    <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold tracking-wide text-violet-900 uppercase">
                      <FileCheck2 className="h-3.5 w-3.5 text-violet-600" />
                      Exams & Eligibility
                    </h3>
                    <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                      <ReadItem label="GPA" value={selectedEntry.requirements.gpa} />
                      <ReadItem label="GRE / GMAT" value={selectedEntry.requirements.greGmat} />
                      <ReadItem label="English Test" value={selectedEntry.requirements.englishTest} />
                      <ReadItem label="LORs" value={selectedEntry.requirements.lors} />
                      <div className="sm:col-span-2">
                        <ReadItem label="SOP Notes" value={selectedEntry.requirements.sopNotes} />
                      </div>
                      <div className="sm:col-span-2">
                        <ReadItem
                          label="Other Requirements"
                          value={selectedEntry.requirements.otherRequirements}
                        />
                      </div>
                    </dl>
                  </section>

                  {/* Funding */}
                  <section className="rounded-2xl border border-emerald-200/80 bg-emerald-50/35 p-4">
                    <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold tracking-wide text-emerald-900 uppercase">
                      <Wallet className="h-3.5 w-3.5 text-emerald-600" />
                      Scholarships, Funding & Living Costs
                    </h3>
                    <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                      <ReadItem
                        label="Tuition Estimate"
                        value={
                          selectedEntry.funding.tuitionEstimate
                            ? `${selectedEntry.funding.currency} ${selectedEntry.funding.tuitionEstimate}`
                            : ''
                        }
                      />
                      <ReadItem
                        label="Living Cost Estimate"
                        value={
                          selectedEntry.funding.livingCostEstimate
                            ? `${selectedEntry.funding.currency} ${selectedEntry.funding.livingCostEstimate}`
                            : ''
                        }
                      />
                      <div className="sm:col-span-2">
                        <ReadItem label="Scholarships" value={selectedEntry.funding.scholarships} />
                      </div>
                      <div className="sm:col-span-2">
                        <ReadItem label="Funding Notes" value={selectedEntry.funding.fundingNotes} />
                      </div>
                    </dl>
                  </section>
                </div>
              );
            })()
          )}
        </div>
      </div>
    </div>
  );
}

const TONE_CLASSES: Record<
  'indigo' | 'violet' | 'emerald',
  { border: string; bg: string; hover: string; title: string; divider: string }
> = {
  indigo: {
    border: 'border-stone-900 border-2 shadow-[3px_3px_0_0_#1c1917]',
    bg: 'bg-[#faf6eb]',
    hover: 'hover:bg-[#f2ebda]',
    title: 'text-stone-900 font-mono-code',
    divider: 'border-stone-300',
  },
  violet: {
    border: 'border-stone-900 border-2 shadow-[3px_3px_0_0_#1c1917]',
    bg: 'bg-[#faf6eb]',
    hover: 'hover:bg-[#f2ebda]',
    title: 'text-stone-900 font-mono-code',
    divider: 'border-stone-300',
  },
  emerald: {
    border: 'border-stone-900 border-2 shadow-[3px_3px_0_0_#1c1917]',
    bg: 'bg-[#faf6eb]',
    hover: 'hover:bg-[#f2ebda]',
    title: 'text-stone-900 font-mono-code',
    divider: 'border-stone-300',
  },
};

function AccordionSection({
  title,
  icon,
  open,
  onToggle,
  tone,
  action,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  tone: 'indigo' | 'violet' | 'emerald';
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const c = TONE_CLASSES[tone];
  return (
    <section className={`overflow-hidden rounded-xl ${c.border} ${c.bg}`}>
      <div
        role="button"
        tabIndex={0}
        onClick={onToggle}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggle();
          }
        }}
        className={`flex cursor-pointer items-center justify-between gap-2 px-4 py-3 transition ${c.hover}`}
      >
        <div className={`flex items-center gap-2 text-xs font-bold tracking-wide uppercase ${c.title}`}>
          {open ? (
            <ChevronDown className="h-3.5 w-3.5 opacity-60" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 opacity-60" />
          )}
          {icon}
          <span>{title}</span>
        </div>
        {action}
      </div>
      {open && <div className={`border-t p-4 ${c.divider}`}>{children}</div>}
    </section>
  );
}

function Field({
  label,
  value,
  placeholder,
  type = 'text',
  onChange,
}: {
  label: string;
  value: string;
  placeholder?: string;
  type?: 'text' | 'url';
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label className="mb-1 block text-[11px] font-semibold text-slate-600">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
      />
    </div>
  );
}

function TextAreaField({
  label,
  value,
  placeholder,
  rows = 2,
  onChange,
}: {
  label: string;
  value: string;
  placeholder?: string;
  rows?: number;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label className="mb-1 block text-[11px] font-semibold text-slate-600">{label}</label>
      <textarea
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
      />
    </div>
  );
}

function ReadItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10.5px] font-semibold text-slate-400 uppercase">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-wrap text-slate-700">{value || '—'}</dd>
    </div>
  );
}
