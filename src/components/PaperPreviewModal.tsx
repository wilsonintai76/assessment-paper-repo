// ============================================================
// PaperPreviewModal — Shared document preview modal
// Supports PDF/text toggle, version switching, marking scheme
// Used by both CoordinatorDashboard and LecturerDashboard
// ============================================================

import React from 'react';
import { Paper, User } from '../types';
import { api } from '../lib/api';
import { X, FileText, Download, Clock, History, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';

interface PaperPreviewModalProps {
  paper: Paper | null;
  user: User;
  activePreviewTab: 'question' | 'marking';
  previewMode: 'pdf' | 'text';
  selectedVersionId: string | undefined;
  onClose: () => void;
  onTabChange: (tab: 'question' | 'marking') => void;
  onModeChange: (mode: 'pdf' | 'text') => void;
  onVersionSelect: (versionId: string | undefined) => void;
  onDownload: (paper: Paper, versionId?: string, isMarkingScheme?: boolean) => void;
}

export function PaperPreviewModal({
  paper,
  user,
  activePreviewTab,
  previewMode,
  selectedVersionId,
  onClose,
  onTabChange,
  onModeChange,
  onVersionSelect,
  onDownload,
}: PaperPreviewModalProps) {
  if (!paper) return null;

  const activeVersion = selectedVersionId
    ? paper.versions.find(v => v.id === selectedVersionId)
    : undefined;
  const displayName = activePreviewTab === 'marking'
    ? (activeVersion ? activeVersion.markingSchemeOriginalName : paper.markingSchemeOriginalName)
    : (activeVersion ? activeVersion.originalName : paper.originalName);
  const isPdf = displayName?.toLowerCase().endsWith('.pdf');

  return (
    <div className="relative z-20" aria-labelledby="preview-modal-title" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm transition-opacity" onClick={onClose} />
      <div className="fixed inset-0 z-10 w-screen overflow-y-auto">
        <div className="flex min-h-full items-end justify-center p-4 text-center sm:items-center sm:p-0">
          <div className="relative transform overflow-hidden rounded-2xl bg-white text-left shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-7xl border border-slate-200">

            {/* Header */}
            <div className="border-b border-slate-100 px-6 py-4 flex items-center justify-between bg-slate-50/50">
              <div>
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2" id="preview-modal-title">
                  <FileText className="w-5 h-5 text-indigo-600" />
                  <span>Document Viewer: {paper.originalName}</span>
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {paper.title ? `${paper.title} • ` : ''}{paper.courseCode || 'No Course Code'} &bull; {paper.assessmentType} ({paper.assessmentSet})
                </p>
              </div>
              <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-500 cursor-pointer">
                <X className="h-6 w-6" aria-hidden="true" />
              </button>
            </div>

            {/* Toolbar */}
            <div className="border-b border-slate-100 px-6 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white">
              <div className="flex flex-wrap gap-2">
                <button onClick={() => onTabChange('question')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer border ${
                    activePreviewTab === 'question' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'}`}>
                  Question Paper
                </button>
                <button onClick={() => onTabChange('marking')} disabled={!paper.markingSchemeFilename}
                  className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer border ${
                    !paper.markingSchemeFilename ? 'opacity-40 cursor-not-allowed bg-slate-100 text-slate-400 border-slate-200'
                    : activePreviewTab === 'marking' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'}`}>
                  Marking Scheme {!paper.markingSchemeFilename && '(N/A)'}
                </button>
              </div>
              <div className="flex gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
                <button onClick={() => onModeChange('pdf')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    previewMode === 'pdf' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}>PDF Preview</button>
                <button onClick={() => onModeChange('text')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    previewMode === 'text' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}>Extracted Text</button>
              </div>
              <button onClick={() => onDownload(paper, selectedVersionId, activePreviewTab === 'marking')}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-indigo-50 border border-indigo-100 rounded-xl text-xs font-bold text-indigo-700 hover:bg-indigo-100 cursor-pointer">
                <Download className="w-3.5 h-3.5" />Download File
              </button>
            </div>

            {/* Main Content */}
            <div className="px-6 py-6 bg-slate-50 grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Viewer */}
              <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                <div className="p-4 bg-slate-50/50 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">
                    {activePreviewTab === 'question'
                      ? (previewMode === 'pdf' ? 'Question Paper Document' : 'Extracted Question Paper Text')
                      : (previewMode === 'pdf' ? 'Marking Scheme Document' : 'Extracted Marking Scheme Text')}
                  </span>
                  <button onClick={() => onDownload(paper, selectedVersionId, activePreviewTab === 'marking')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700 cursor-pointer">
                    <Download className="w-3.5 h-3.5" />Download
                  </button>
                </div>

                {previewMode === 'pdf' ? (
                  isPdf ? (
                    <div className="w-full h-[600px] bg-slate-100">
                      <iframe src={api.getPaperViewUrl(paper.id, user.id, selectedVersionId, activePreviewTab === 'marking')}
                        className="w-full h-full border-0" title="Document PDF Preview" />
                    </div>
                  ) : (
                    <div className="text-center py-20 text-slate-500 bg-white">
                      <AlertCircle className="w-12 h-12 text-amber-500 mx-auto mb-4" />
                      <p className="font-bold text-slate-800 text-base">PDF Preview not available for this format.</p>
                      <p className="text-xs text-slate-500 mt-2 max-w-md mx-auto">
                        The file "{displayName || 'document'}" is not a PDF.
                      </p>
                      <div className="mt-6 flex justify-center gap-3">
                        <button onClick={() => onModeChange('text')}
                          className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl cursor-pointer">View Extracted Text</button>
                        <button onClick={() => onDownload(paper, selectedVersionId, activePreviewTab === 'marking')}
                          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl cursor-pointer">Download and Open</button>
                      </div>
                    </div>
                  )
                ) : (
                  <div className="p-6 h-[600px] overflow-y-auto font-mono text-xs text-slate-200 whitespace-pre-wrap leading-relaxed bg-slate-950 rounded-b-xl">
                    {activePreviewTab === 'question'
                      ? (paper.extractedText?.trim() || <NoTextPlaceholder label="question paper" />)
                      : (paper.markingSchemeExtractedText?.trim() || <NoTextPlaceholder label="marking scheme" />)}
                  </div>
                )}
              </div>

              {/* Right: Metadata & Versions */}
              <div className="lg:col-span-4 space-y-6">
                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-xs">
                  <div>
                    <span className="inline-flex items-center gap-1.5 px-2 py-1 bg-indigo-50 text-indigo-700 text-[10px] font-bold rounded-lg uppercase tracking-wider mb-2">Paper Metadata</span>
                    <h4 className="text-base font-extrabold text-slate-800 leading-snug break-all">{paper.title || paper.originalName}</h4>
                    <p className="text-xs font-bold text-slate-500 mt-1.5 flex items-center gap-1.5">
                      <span className="px-1.5 py-0.5 bg-slate-100 rounded text-slate-600 font-mono text-[10px]">{paper.courseCode || 'NO COURSE CODE'}</span>
                      &bull; {paper.assessmentType} ({paper.assessmentSet})
                    </p>
                  </div>

                  <div className="border-t border-slate-100 pt-4 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-medium px-3 py-2 rounded-xl border"
                      style={{ color: paper.markingSchemeFilename ? '#047857' : '#b45309', backgroundColor: paper.markingSchemeFilename ? '#ecfdf5' : '#fffbeb', borderColor: paper.markingSchemeFilename ? '#a7f3d0' : '#fde68a' }}>
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: paper.markingSchemeFilename ? '#10b981' : '#f59e0b' }} />
                      {paper.markingSchemeFilename ? 'Marking Scheme Attached' : 'Pending Marking Scheme'}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-indigo-700 bg-indigo-50/70 border border-indigo-100 px-3 py-2 rounded-xl font-medium">
                      <span className="w-2 h-2 rounded-full bg-indigo-500" />
                      {paper.extractedText ? 'Text Content Indexed' : 'Text Unindexed'}
                    </div>
                  </div>

                  <div className="border-t border-slate-100 pt-4 space-y-2 text-xs">
                    <div className="flex justify-between"><span className="text-slate-400">Filename:</span><span className="text-slate-700 font-bold truncate max-w-[180px]" title={paper.originalName}>{paper.originalName}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">Modified:</span><span className="text-slate-700 font-bold">{format(new Date(paper.updatedAt), 'MMM dd, yyyy • HH:mm')}</span></div>
                  </div>

                  {paper.tags.length > 0 && (
                    <div className="border-t border-slate-100 pt-4">
                      <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Tags</span>
                      <div className="flex gap-1.5 flex-wrap">
                        {paper.tags.map(tag => (
                          <span key={tag} className="px-2 py-0.5 bg-slate-100 text-slate-600 text-[10px] font-bold rounded-md uppercase">{tag}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Version switcher */}
                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                      <History className="w-3.5 h-3.5" />Version History
                    </span>
                    <span className="text-[10px] font-bold text-indigo-600 font-mono bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-100">
                      {paper.versions.length} {paper.versions.length === 1 ? 'Version' : 'Versions'}
                    </span>
                  </div>
                  <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                    {[...paper.versions].reverse().map((ver, idx) => {
                      const originalIdx = paper.versions.length - 1 - idx;
                      const isSelected = selectedVersionId === ver.id || (!selectedVersionId && idx === 0);
                      return (
                        <div key={ver.id}
                          onClick={() => onVersionSelect(idx === 0 ? undefined : ver.id)}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                            isSelected ? 'bg-indigo-50/50 border-indigo-200 ring-2 ring-indigo-500/15' : 'border-slate-100 bg-slate-50/30 hover:bg-slate-50'}`}>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-slate-900">Version v{originalIdx + 1}</span>
                              {idx === 0 && <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-800 text-[9px] font-bold rounded-sm uppercase">Latest</span>}
                            </div>
                            <button onClick={(e) => { e.stopPropagation(); onDownload(paper, ver.id, activePreviewTab === 'marking'); }}
                              className="p-1.5 hover:bg-indigo-100 text-slate-500 hover:text-indigo-600 rounded-lg cursor-pointer border-0 bg-transparent">
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="space-y-1.5 text-[10px] text-slate-500 font-medium border-t border-slate-100 pt-2 mt-2">
                            <p className="flex items-center gap-1"><Clock className="w-3 h-3 text-slate-400 shrink-0" />{format(new Date(ver.uploadedAt), 'MMM dd, yyyy • HH:mm')}</p>
                            <p className="truncate"><span className="text-slate-400">File: </span><span className="font-mono text-slate-600">{ver.originalName}</span></p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 px-6 py-4 flex items-center justify-end bg-slate-50/50 rounded-b-2xl">
              <button onClick={onClose} className="px-5 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold uppercase tracking-wider rounded-xl cursor-pointer">Close Viewer</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function NoTextPlaceholder({ label }: { label: string }) {
  return (
    <div className="text-center py-12 text-slate-500 font-sans">
      <AlertCircle className="w-8 h-8 text-slate-400 mx-auto mb-2" />
      <p className="font-semibold text-slate-300">No extracted text for {label}.</p>
      <p className="text-[11px] text-slate-500 mt-1">Download the file to review its contents.</p>
    </div>
  );
}
