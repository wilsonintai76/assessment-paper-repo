// ============================================================
// DownloadConfirmModal — Shared secure download confirmation
// Used by both CoordinatorDashboard and LecturerDashboard
// ============================================================

import React from 'react';
import { Paper } from '../types';
import { Download, ShieldAlert } from 'lucide-react';
import { api } from '../lib/api';

interface DownloadConfirmModalProps {
  data: { paper: Paper; versionId?: string; isMarkingScheme?: boolean } | null;
  userId: string;
  onClose: () => void;
}

export function DownloadConfirmModal({ data, userId, onClose }: DownloadConfirmModalProps) {
  if (!data) return null;
  const { paper, versionId, isMarkingScheme } = data;

  const fileName = isMarkingScheme
    ? (versionId ? paper.versions.find(v => v.id === versionId)?.markingSchemeOriginalName : paper.markingSchemeOriginalName) || 'Marking Scheme.pdf'
    : (versionId ? paper.versions.find(v => v.id === versionId)?.originalName : paper.originalName) || 'Question Paper.pdf';

  return (
    <div className="relative z-50" aria-labelledby="download-modal-title" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity" onClick={onClose} />
      <div className="fixed inset-0 z-50 w-screen overflow-y-auto">
        <div className="flex min-h-full items-end justify-center p-4 text-center sm:items-center sm:p-0">
          <div className="relative transform overflow-hidden rounded-2xl bg-white text-left shadow-2xl transition-all sm:my-8 sm:w-full sm:max-w-lg border border-slate-200">
            <div className="p-6">
              <div className="flex items-center gap-3 text-amber-600 mb-4">
                <div className="w-10 h-10 bg-amber-50 rounded-xl flex items-center justify-center shrink-0 border border-amber-100">
                  <ShieldAlert className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900" id="download-modal-title">Confirm Secure Download</h3>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">Please review the document metadata before downloading.</p>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3.5 text-xs text-slate-700">
                <div className="grid grid-cols-3 gap-2 py-1 border-b border-slate-200/60">
                  <span className="font-semibold text-slate-400 uppercase tracking-wider text-[10px]">Course Code</span>
                  <span className="col-span-2 text-indigo-700 font-bold font-mono">{paper.courseCode || 'N/A'}</span>
                </div>
                <div className="grid grid-cols-3 gap-2 py-1 border-b border-slate-200/60">
                  <span className="font-semibold text-slate-400 uppercase tracking-wider text-[10px]">Assessment Type</span>
                  <span className="col-span-2 text-slate-800 font-semibold">{paper.assessmentType} ({paper.assessmentSet})</span>
                </div>
                <div className="grid grid-cols-3 gap-2 py-1 border-b border-slate-200/60">
                  <span className="font-semibold text-slate-400 uppercase tracking-wider text-[10px]">Target Version</span>
                  <span className="col-span-2 text-slate-900 font-bold flex items-center gap-1.5">
                    <span className="px-1.5 py-0.5 bg-indigo-100 text-indigo-800 font-mono text-[10px] rounded-md font-bold">
                      v{versionId ? paper.versions.findIndex(v => v.id === versionId) + 1 : paper.versions.length}
                    </span>
                    {!versionId && (
                      <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-800 text-[9px] rounded-sm font-bold uppercase tracking-wider">Latest Version</span>
                    )}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 py-1">
                  <span className="font-semibold text-slate-400 uppercase tracking-wider text-[10px]">File Name</span>
                  <span className="col-span-2 text-slate-800 font-mono font-medium truncate max-w-[280px]" title={fileName}>{fileName}</span>
                </div>
              </div>

              <div className="mt-4 flex gap-2.5 items-start p-3 bg-amber-50 border border-amber-200/70 rounded-xl text-amber-800 text-[11px] leading-relaxed">
                <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
                <div>
                  <span className="font-bold">Security & Audit Reminder:</span> This download event will be permanently recorded in the tamper-proof system audit log. Please ensure this document is handled in accordance with academic integrity guidelines.
                </div>
              </div>

              <div className="mt-6 flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button type="button" onClick={onClose}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold uppercase tracking-wider rounded-xl cursor-pointer border border-slate-200 transition-colors">Cancel</button>
                <button type="button" onClick={() => { api.downloadPaper(paper.id, userId, versionId, isMarkingScheme); onClose(); }}
                  className="px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold uppercase tracking-wider rounded-xl cursor-pointer transition-colors shadow-md shadow-amber-100 flex items-center gap-1.5">
                  <Download className="w-3.5 h-3.5" />Download PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
