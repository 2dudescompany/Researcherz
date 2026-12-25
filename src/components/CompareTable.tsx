import { useMemo, useState } from 'react';
import { ArrowUpDown, ExternalLink, MapPin } from 'lucide-react';
import type { Member, University, UniversityEntry } from '../types';
import { STATUS_META } from '../lib/constants';

interface CompareTableProps {
  universities: University[];
  entries: UniversityEntry[];
  members: Member[];
  onOpenUniversity: (universityId: string, userId?: string) => void;
}

type SortKey = 'university' | 'country' | 'member' | 'status' | 'tuition';

export function CompareTable({
  universities,
  entries,
  members,
  onOpenUniversity,
}: CompareTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>('university');
  const [asc, setAsc] = useState(true);

  const uniMap = useMemo(() => new Map(universities.map((u) => [u.id, u])), [universities]);
  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  const rows = useMemo(() => {
    const out = entries
      .map((entry) => {
        const university = uniMap.get(entry.universityId);
        const member = memberMap.get(entry.userId);
        if (!university || !member) return null;
        return { entry, university, member };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);

    out.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'university':
          cmp = a.university.name.localeCompare(b.university.name);
          break;
        case 'country':
          cmp = a.university.country.localeCompare(b.university.country);
          break;
        case 'member':
          cmp = a.member.displayName.localeCompare(b.member.displayName);
          break;
        case 'status':
          cmp = a.entry.status.localeCompare(b.entry.status);
          break;
        case 'tuition':
          cmp = (a.entry.funding.tuitionEstimate || '').localeCompare(
            b.entry.funding.tuitionEstimate || ''
          );
          break;
      }
      return asc ? cmp : -cmp;
    });
    return out;
  }, [entries, uniMap, memberMap, sortKey, asc]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setAsc((v) => !v);
    else {
      setSortKey(key);
      setAsc(true);
    }
  };

  if (rows.length === 0) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-50 p-8 text-center">
        <div className="max-w-sm">
          <p className="font-display text-base font-bold text-slate-800">
            No matching universities to compare
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Adjust your filters or use the search bar above to pin your first university.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-[#f5efe1]">
      <div className="slim-scroll flex-1 overflow-auto p-5 pr-9">
        <div className="overflow-hidden rounded-2xl border-2 border-stone-900 bg-[#fffdf7] shadow-[5px_5px_0_0_#1c1917]">
          <table className="w-full min-w-[1050px] border-collapse text-left text-xs">
            <thead>
              <tr className="font-mono-code border-b-2 border-stone-900 bg-[#ebe1ca] text-[10.5px] font-bold tracking-wide text-stone-800 uppercase">
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('university')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    University <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('country')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Location <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('member')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    User <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('status')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Status <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3">Courses</th>
                <th className="px-3 py-3">Exams & Eligibility</th>
                <th className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('tuition')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Cost & Scholarships <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3">Notes</th>
                <th className="px-3 py-3 text-right">Map</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map(({ entry, university, member }) => {
                const status = STATUS_META[entry.status];
                const courseNames = entry.courses.map((c) => c.name.trim()).filter(Boolean);
                const reqSummary = [
                  entry.requirements.gpa && `GPA: ${entry.requirements.gpa}`,
                  entry.requirements.greGmat && `GRE/GMAT: ${entry.requirements.greGmat}`,
                  entry.requirements.englishTest && `Eng: ${entry.requirements.englishTest}`,
                  entry.requirements.lors && `LORs: ${entry.requirements.lors}`,
                ].filter(Boolean);

                return (
                  <tr
                    key={entry.id}
                    onClick={() => onOpenUniversity(university.id, member.id)}
                    className="cursor-pointer transition hover:bg-blue-50/40"
                  >
                    <td className="px-4 py-3 align-top">
                      <div className="font-semibold text-slate-900">{university.name}</div>
                    </td>
                    <td className="px-3 py-3 align-top text-slate-600">
                      {[university.city, university.country].filter(Boolean).join(', ')}
                    </td>
                    <td className="px-3 py-3 align-top">
                      <span
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold"
                        style={{
                          backgroundColor: `${member.tokenColor}18`,
                          color: member.tokenColor,
                        }}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: member.tokenColor }}
                        />
                        {member.displayName}
                      </span>
                    </td>
                    <td className="px-3 py-3 align-top">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${status.bg} ${status.text} ${status.border}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
                        {status.label}
                      </span>
                    </td>
                    <td className="max-w-[220px] px-3 py-3 align-top text-slate-700">
                      {courseNames.length > 0 ? (
                        <div className="flex flex-col gap-1">
                          {courseNames.slice(0, 3).map((name, i) => (
                            <div key={i} className="truncate font-medium">
                              {name}
                            </div>
                          ))}
                          {courseNames.length > 3 && (
                            <span className="text-[10px] text-slate-400">
                              +{courseNames.length - 3} more
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">None added</span>
                      )}
                    </td>
                    <td className="max-w-[220px] px-3 py-3 align-top text-slate-600">
                      {reqSummary.length > 0 ? (
                        <div className="space-y-0.5">
                          {reqSummary.map((line, i) => (
                            <div key={i} className="truncate">
                              {line}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="max-w-[210px] px-3 py-3 align-top text-slate-600">
                      {entry.funding.tuitionEstimate && (
                        <div className="font-medium text-slate-800">
                          Tuition: {entry.funding.currency} {entry.funding.tuitionEstimate}
                        </div>
                      )}
                      {entry.funding.livingCostEstimate && (
                        <div>
                          Living: {entry.funding.currency} {entry.funding.livingCostEstimate}
                        </div>
                      )}
                      {entry.funding.scholarships && (
                        <div className="mt-0.5 truncate text-emerald-700">
                          ★ {entry.funding.scholarships}
                        </div>
                      )}
                      {!entry.funding.tuitionEstimate &&
                        !entry.funding.livingCostEstimate &&
                        !entry.funding.scholarships && <span className="text-slate-400">—</span>}
                    </td>
                    <td className="max-w-[200px] px-3 py-3 align-top text-slate-600">
                      <div className="line-clamp-2">{entry.extraNotes || '—'}</div>
                    </td>
                    <td className="px-3 py-3 text-right align-top">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenUniversity(university.id, member.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <MapPin className="h-3 w-3" />
                        Open
                        <ExternalLink className="h-2.5 w-2.5 opacity-60" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
