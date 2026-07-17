import React, { useState, useEffect } from 'react';
import { User, Paper, AuditLog } from '../types';
import { ASSESSMENT_TYPES_LIST, categorizeAssessments, getAssessmentPlural } from '../constants/assessments';
import { api, PaperSearchParams } from '../lib/api';
import { Search, Download, FileText, Tag, Clock, Filter, ChevronDown, ChevronUp, History, Eye, X, Settings, AlertCircle, ShieldAlert, Info } from 'lucide-react';
import { format } from 'date-fns';
import { ProfileModal } from './ProfileModal';
import { PaperPreviewModal } from './PaperPreviewModal';
import { DownloadConfirmModal } from './DownloadConfirmModal';

interface LecturerDashboardProps {
  user: User;
  onLogout: () => void;
  onUpdateUser?: (user: User) => void;
}

export function LecturerDashboard({ user, onLogout, onUpdateUser }: LecturerDashboardProps) {
  const [papers, setPapers] = useState<Paper[]>([]);
  const [searchParams, setSearchParams] = useState<PaperSearchParams>({ query: '' });
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [sortBy, setSortBy] = useState<string>('date-uploaded-desc');
  const [viewLayout, setViewLayout] = useState<'grouped' | 'list'>('grouped');

  const handleSortHeader = (field: 'title' | 'date-uploaded' | 'date-modified' | 'type') => {
    if (field === 'title') {
      setSortBy(prev => prev === 'title-asc' || prev === 'name-asc' ? 'title-desc' : 'title-asc');
    } else if (field === 'date-uploaded') {
      setSortBy(prev => prev === 'date-uploaded-desc' ? 'date-uploaded-asc' : 'date-uploaded-desc');
    } else if (field === 'date-modified') {
      setSortBy(prev => prev === 'date-modified-desc' || prev === 'date-desc' ? 'date-modified-asc' : 'date-modified-desc');
    } else if (field === 'type') {
      setSortBy(prev => prev === 'type-asc' ? 'type-desc' : 'type-asc');
    }
  };
  const [selectedPaper, setSelectedPaper] = useState<Paper | null>(null);
  const [paperAuditLogs, setPaperAuditLogs] = useState<AuditLog[]>([]);
  const [modalActiveTab, setModalActiveTab] = useState<'versions' | 'audit'>('versions');
  const [selectedTypeTab, setSelectedTypeTab] = useState<string>('ALL');
  
  // Preview Modal State
  const [previewPaper, setPreviewPaper] = useState<Paper | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [activePreviewTab, setActivePreviewTab] = useState<'question' | 'marking'>('question');
  const [previewMode, setPreviewMode] = useState<'pdf' | 'text'>('pdf');
  const [selectedVersionId, setSelectedVersionId] = useState<string | undefined>(undefined);
  const [downloadConfirmData, setDownloadConfirmData] = useState<{ paper: Paper; versionId?: string; isMarkingScheme?: boolean } | null>(null);
  
  const handleInitiateDownload = (paper: Paper, versionId?: string, isMarkingScheme?: boolean) => {
    setDownloadConfirmData({ paper, versionId, isMarkingScheme });
  };
  
  // For selecting authors in filter
  const [users, setUsers] = useState<User[]>([]);

  // Profile Settings (managed by shared ProfileModal)
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  useEffect(() => {
    api.getUsers().then(setUsers);
  }, []);

  useEffect(() => {
    if (selectedPaper) {
      setModalActiveTab('versions');
      api.getAuditLogs(selectedPaper.id)
        .then(setPaperAuditLogs)
        .catch(err => console.error('Failed to fetch paper audit logs', err));
    } else {
      setPaperAuditLogs([]);
    }
  }, [selectedPaper]);

  const fetchPapers = async () => {
    setLoading(true);
    try {
      const data = await api.getPapers(searchParams);
      setPapers(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      fetchPapers();
    }, 300);
    return () => clearTimeout(delayDebounceFn);
  }, [searchParams]);

  const handleFilterChange = (key: keyof PaperSearchParams, value: string) => {
    setSearchParams(prev => ({ ...prev, [key]: value }));
  };

  const handlePreviewPaper = async (paperId: string) => {
    setIsPreviewLoading(true);
    try {
      const details = await api.getPaperDetails(paperId);
      setPreviewPaper(details);
      setActivePreviewTab('question');
      setSelectedVersionId(undefined);
    } catch (error) {
      console.error('Failed to load paper details', error);
      alert('Failed to load paper content.');
    } finally {
      setIsPreviewLoading(false);
    }
  };

  const sortedPapers = [...papers].sort((a, b) => {
    switch (sortBy) {
      case 'date-uploaded-desc':
        return new Date(b.createdAt || b.updatedAt).getTime() - new Date(a.createdAt || a.updatedAt).getTime();
      case 'date-uploaded-asc':
        return new Date(a.createdAt || a.updatedAt).getTime() - new Date(b.createdAt || b.updatedAt).getTime();
      case 'date-modified-desc':
      case 'date-desc':
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      case 'date-modified-asc':
      case 'date-asc':
        return new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
      case 'title-asc':
      case 'name-asc':
        return a.originalName.localeCompare(b.originalName);
      case 'title-desc':
      case 'name-desc':
        return b.originalName.localeCompare(a.originalName);
      case 'type-asc':
        return a.assessmentType.localeCompare(b.assessmentType);
      case 'type-desc':
        return b.assessmentType.localeCompare(a.assessmentType);
      case 'file-type': {
        const extA = (a.fileType || 'pdf').toLowerCase();
        const extB = (b.fileType || 'pdf').toLowerCase();
        return extA.localeCompare(extB);
      }
      default:
        return 0;
    }
  });

  return (
    <div className="flex flex-col h-screen w-full bg-slate-50 font-sans text-slate-800">
      <nav className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
            <div className="w-4 h-4 bg-white rounded-sm"></div>
          </div>
          <div className="flex flex-col">
            <span className="text-lg font-black tracking-tight text-slate-900 leading-none">CORE<span className="text-indigo-600">VAULT</span></span>
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">DJJ10243: Workshop Tech</span>
          </div>
        </div>
        <div className="flex-1 max-w-xl px-12">
          <div className="relative flex gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                placeholder="Search assessment papers, tags, or course codes..."
                className="w-full bg-slate-100 border-none rounded-full py-2 pl-10 pr-4 text-sm focus:ring-2 focus:ring-indigo-500"
                value={searchParams.query || ''}
                onChange={(e) => handleFilterChange('query', e.target.value)}
              />
              <div className="absolute left-3 top-2 text-slate-400">
                <Search className="w-5 h-5" />
              </div>
            </div>
            <button 
              onClick={() => setShowFilters(!showFilters)}
              className={`px-3 py-2 rounded-full text-sm font-medium flex items-center gap-2 transition-colors ${showFilters ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
            >
              <Filter className="w-4 h-4" />
              Filters
            </button>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex flex-col items-end">
            <span className="text-sm font-semibold">{user.name}</span>
            <span className="text-xs text-indigo-600 font-medium px-2 py-0.5 bg-indigo-50 rounded-full capitalize">{user.role}</span>
          </div>
          <button 
            onClick={() => setIsProfileOpen(true)}
            className="text-slate-400 hover:text-slate-900 p-1.5 hover:bg-slate-100 rounded-full cursor-pointer transition-colors"
            title="My Profile"
          >
            <Settings className="w-5 h-5" />
          </button>
          <button onClick={onLogout} className="text-slate-400 hover:text-slate-900 ml-2 cursor-pointer" title="Sign out">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path></svg>
          </button>
        </div>
      </nav>

      {showFilters && (
        <div className="bg-white border-b border-slate-200 px-8 py-4 shrink-0 shadow-sm z-10">
          <div className="max-w-5xl mx-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Content Search</label>
              <input
                type="text"
                placeholder="Keywords in PDF..."
                className="w-full bg-white border border-slate-300 rounded-lg py-1.5 px-3 text-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                value={searchParams.contentQuery || ''}
                onChange={(e) => handleFilterChange('contentQuery', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Author</label>
              <select
                className="w-full bg-white border border-slate-300 rounded-lg py-1.5 px-3 text-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                value={searchParams.author || ''}
                onChange={(e) => handleFilterChange('author', e.target.value)}
              >
                <option value="">All Authors</option>
                {users.map(u => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Date From</label>
              <input
                type="date"
                className="w-full bg-white border border-slate-300 rounded-lg py-1.5 px-3 text-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                value={searchParams.startDate || ''}
                onChange={(e) => handleFilterChange('startDate', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Date To</label>
              <input
                type="date"
                className="w-full bg-white border border-slate-300 rounded-lg py-1.5 px-3 text-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                value={searchParams.endDate || ''}
                onChange={(e) => handleFilterChange('endDate', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">File Type</label>
              <select
                className="w-full bg-white border border-slate-300 rounded-lg py-1.5 px-3 text-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                value={searchParams.fileType || ''}
                onChange={(e) => handleFilterChange('fileType', e.target.value)}
              >
                <option value="">All Formats</option>
                <option value="pdf">PDF</option>
                <option value="docx">Word (DOCX)</option>
                <option value="doc">Word (DOC)</option>
                <option value="zip">ZIP Archive</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Assessment Type</label>
              <select
                className="w-full bg-white border border-slate-300 rounded-lg py-1.5 px-3 text-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                value={searchParams.assessmentType || ''}
                onChange={(e) => {
                  const val = e.target.value;
                  handleFilterChange('assessmentType', val);
                  setSelectedTypeTab(val || 'ALL');
                }}
              >
                <option value="">All Types</option>
                {ASSESSMENT_TYPES_LIST.map(type => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-1 overflow-hidden">
        <aside className="w-64 bg-slate-50 border-r border-slate-200 flex-col p-6 hidden md:flex shrink-0">
          <div className="space-y-1 mb-8">
            <div className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">Main Menu</div>
            <button
              className="w-full flex items-center gap-3 px-4 py-2.5 bg-indigo-600 text-white rounded-xl font-medium"
            >
              <FileText className="w-5 h-5" />
              Repository
            </button>
          </div>
        </aside>

        <main className="flex-1 p-8 overflow-y-auto">
          <header className="flex justify-between items-end mb-8">
            <div>
              <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Papers Portal</h1>
              <p className="text-slate-500 mt-1">Browse and download examination materials.</p>
            </div>
          </header>

          {loading ? (
            <div className="flex justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Course Header Banner */}
              <div className="bg-linear-to-r from-slate-900 to-indigo-950 text-white p-6 rounded-2xl border border-indigo-950 shadow-md">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] bg-indigo-500/20 text-indigo-300 font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full border border-indigo-500/30">
                      Course Code: DJJ10243
                    </span>
                    <h2 className="text-xl font-black tracking-tight mt-2 text-white">Workshop Technology Repository</h2>
                    <p className="text-xs text-indigo-200/80 mt-1 max-w-xl font-medium">
                      All academic assessment files are organized exclusively for the DJJ10243 Workshop Technology course, categorized by assessment type and set.
                    </p>
                  </div>
                  <div className="hidden sm:block">
                    <span className="text-3xl font-extrabold text-indigo-400/20 select-none">DJJ10243</span>
                  </div>
                </div>
              </div>

              {/* Dynamic Sorting Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white px-6 py-4 border border-slate-200 rounded-2xl shadow-sm">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="text-sm font-semibold text-slate-600">
                    Total Assessments Loaded: <strong className="text-slate-900">{papers.length}</strong>
                  </span>
                  
                  {/* View layout toggle */}
                  <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
                    <button
                      onClick={() => setViewLayout('grouped')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        viewLayout === 'grouped'
                          ? 'bg-white text-indigo-700 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Grouped View
                    </button>
                    <button
                      onClick={() => setViewLayout('list')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        viewLayout === 'list'
                          ? 'bg-white text-indigo-700 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Table View
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Sort By</span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="bg-slate-50 border border-slate-200 rounded-lg py-1 px-2.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-indigo-500 cursor-pointer"
                  >
                    <option value="date-uploaded-desc">Date Uploaded (Newest)</option>
                    <option value="date-uploaded-asc">Date Uploaded (Oldest)</option>
                    <option value="date-modified-desc">Last Modified (Newest)</option>
                    <option value="date-modified-asc">Last Modified (Oldest)</option>
                    <option value="title-asc">Title (A-Z)</option>
                    <option value="title-desc">Title (Z-A)</option>
                    <option value="type-asc">Assessment Type (A-Z)</option>
                    <option value="type-desc">Assessment Type (Z-A)</option>
                    <option value="file-type">File Type</option>
                  </select>
                </div>
              </div>

              {/* Assessment Type Tab Filters */}
              <div className="flex flex-wrap border border-slate-200 p-1.5 rounded-2xl bg-white shadow-sm gap-1">
                {[
                  { id: 'ALL', label: 'All Assessments', count: papers.length },
                  ...ASSESSMENT_TYPES_LIST.map(type => {
                    const label = type === 'QUIZ' ? 'Quizzes' :
                                  type === 'TEST' ? 'Tests' :
                                  type === 'ASSIGNMENT' ? 'Assignments' :
                                  type === 'CASE STUDY' ? 'Case Studies' :
                                  type === 'PRESENTATION' ? 'Presentations' : type;
                    const categorized = categorizeAssessments(papers);
                    return { id: type, label, count: categorized[type]?.length || 0 };
                  })
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setSelectedTypeTab(tab.id);
                      handleFilterChange('assessmentType', tab.id === 'ALL' ? '' : tab.id);
                    }}
                    className={`flex-1 min-w-[120px] flex items-center justify-center gap-2 py-2.5 px-3 text-[11px] font-bold rounded-xl uppercase tracking-wider transition-all cursor-pointer ${
                      selectedTypeTab === tab.id
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-100'
                        : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-extrabold ${selectedTypeTab === tab.id ? 'bg-indigo-700 text-white' : 'bg-slate-100 text-slate-600'}`}>
                      {tab.count}
                    </span>
                  </button>
                ))}
              </div>

              {viewLayout === 'grouped' ? (
                /* Grouped Lists */
                ASSESSMENT_TYPES_LIST.map((type) => {
                  if (selectedTypeTab !== 'ALL' && selectedTypeTab !== type) return null;
                  const sortedCategorized = categorizeAssessments(sortedPapers);
                  const groupPapers = sortedCategorized[type] || [];

                  // If filtering only a single tab, and it is empty, show a clean message.
                  if (selectedTypeTab !== 'ALL' && groupPapers.length === 0) {
                    return (
                      <div key={type} className="bg-white p-12 text-center rounded-2xl border border-slate-200 shadow-sm">
                        <FileText className="mx-auto h-12 w-12 text-slate-300 mb-3" />
                        <h3 className="text-base font-bold text-slate-800">No {getAssessmentPlural(type).toLowerCase()} uploaded yet</h3>
                        <p className="text-xs text-slate-500 mt-1">Coordinators will upload secure {type} sets when available.</p>
                      </div>
                    );
                  }

                  // For ALL view, only show the category if it has items.
                  if (selectedTypeTab === 'ALL' && groupPapers.length === 0) return null;

                  return (
                    <div key={type} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden mb-6">
                      <div className="bg-slate-50 border-b border-slate-200 px-6 py-4 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-2.5 h-2.5 rounded-full bg-indigo-600"></div>
                          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-widest">{getAssessmentPlural(type)}</h3>
                        </div>
                        <span className="text-[11px] bg-indigo-100 text-indigo-800 px-2.5 py-1 rounded-full font-bold">
                          {groupPapers.length} {groupPapers.length === 1 ? 'document' : 'documents'}
                        </span>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-slate-100 bg-slate-50/20">
                              <th 
                                onClick={() => handleSortHeader('title')}
                                className="px-6 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider cursor-pointer hover:text-indigo-600 transition-colors select-none group"
                              >
                                <div className="flex items-center gap-1">
                                  <span>Document Name</span>
                                  <span className="inline-flex">
                                    {sortBy === 'title-asc' || sortBy === 'name-asc' ? (
                                      <ChevronUp className="w-3.5 h-3.5 text-indigo-600" />
                                    ) : sortBy === 'title-desc' || sortBy === 'name-desc' ? (
                                      <ChevronDown className="w-3.5 h-3.5 text-indigo-600" />
                                    ) : (
                                      <ChevronDown className="w-3.5 h-3.5 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity" />
                                    )}
                                  </span>
                                </div>
                              </th>
                              <th className="px-6 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Set</th>
                              <th className="px-6 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Tags</th>
                              <th className="px-6 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Version</th>
                              <th 
                                onClick={() => handleSortHeader('date-modified')}
                                className="px-6 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider cursor-pointer hover:text-indigo-600 transition-colors select-none group"
                              >
                                <div className="flex items-center gap-1">
                                  <span>Last Modified</span>
                                  <span className="inline-flex">
                                    {sortBy === 'date-modified-asc' || sortBy === 'date-asc' ? (
                                      <ChevronUp className="w-3.5 h-3.5 text-indigo-600" />
                                    ) : sortBy === 'date-modified-desc' || sortBy === 'date-desc' ? (
                                      <ChevronDown className="w-3.5 h-3.5 text-indigo-600" />
                                    ) : (
                                      <ChevronDown className="w-3.5 h-3.5 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity" />
                                    )}
                                  </span>
                                </div>
                              </th>
                              <th className="px-6 py-3"></th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {groupPapers.map((paper) => (
                              <tr key={paper.id} className="hover:bg-slate-50/50 transition-colors">
                                <td className="px-6 py-4">
                                  <div className="flex items-start gap-2.5">
                                    <span className={`px-1.5 py-0.5 text-[9px] font-bold rounded uppercase shrink-0 mt-0.5 select-none ${
                                      (paper.fileType || 'pdf') === 'pdf' ? 'bg-rose-50 text-rose-600 border border-rose-100' :
                                      (paper.fileType || 'pdf').startsWith('doc') ? 'bg-blue-50 text-blue-600 border border-blue-100' :
                                      'bg-slate-100 text-slate-600 border border-slate-200'
                                    }`}>
                                      {paper.fileType || 'pdf'}
                                    </span>
                                    <div>
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <span className="font-semibold text-slate-900 leading-relaxed break-all">{paper.originalName}</span>
                                      </div>
                                      {paper.markingSchemeOriginalName && (
                                        <div className="text-xs text-slate-500 font-semibold mt-1 flex items-center gap-1.5">
                                          <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                          <span className="break-all">Scheme: {paper.markingSchemeOriginalName}</span>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </td>
                                <td className="px-6 py-4">
                                  <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 uppercase tracking-wide">
                                    {paper.assessmentSet || 'Set A'}
                                  </span>
                                </td>
                                <td className="px-6 py-4">
                                  <div className="flex gap-1.5 flex-wrap">
                                    {paper.tags.map(tag => (
                                      <span key={tag} className="px-2 py-0.5 bg-slate-100 text-slate-600 text-[10px] font-bold rounded-md uppercase">
                                        {tag}
                                      </span>
                                    ))}
                                  </div>
                                </td>
                                <td className="px-6 py-4 text-xs text-slate-600 font-medium">v{paper.versions?.length || 1}</td>
                                <td className="px-6 py-4 text-xs text-slate-500">{format(new Date(paper.updatedAt), 'MMM dd, yyyy â€¢ HH:mm')}</td>
                                <td className="px-6 py-4 text-right whitespace-nowrap">
                                  <button
                                    onClick={() => handlePreviewPaper(paper.id)}
                                    className="mr-3 text-slate-400 hover:text-indigo-600 cursor-pointer inline-block align-middle"
                                    title="View Content"
                                  >
                                    <Eye className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => setSelectedPaper(paper)}
                                    className="text-slate-400 hover:text-indigo-600 cursor-pointer inline-block align-middle"
                                    title="Version History"
                                  >
                                    <History className="w-4 h-4" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })
              ) : (
                /* Consolidated Table View */
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden mb-6">
                  {sortedPapers.length === 0 ? (
                    <div className="p-12 text-center">
                      <FileText className="mx-auto h-12 w-12 text-slate-300 mb-3" />
                      <h3 className="text-base font-bold text-slate-800">No Assessment Papers Found</h3>
                      <p className="text-xs text-slate-500 mt-1">Check back later or adjust your filters.</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-100 bg-slate-50/20">
                            <th 
                              onClick={() => handleSortHeader('title')}
                              className="px-6 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider cursor-pointer hover:text-indigo-600 transition-colors select-none group"
                            >
                              <div className="flex items-center gap-1">
                                <span>Document Name</span>
                                <span className="inline-flex">
                                  {sortBy === 'title-asc' || sortBy === 'name-asc' ? (
                                    <ChevronUp className="w-3.5 h-3.5 text-indigo-600" />
                                  ) : sortBy === 'title-desc' || sortBy === 'name-desc' ? (
                                    <ChevronDown className="w-3.5 h-3.5 text-indigo-600" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity" />
                                  )}
                                </span>
                              </div>
                            </th>
                            <th className="px-6 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Set</th>
                            <th 
                              onClick={() => handleSortHeader('type')}
                              className="px-6 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider cursor-pointer hover:text-indigo-600 transition-colors select-none group"
                            >
                              <div className="flex items-center gap-1">
                                <span>Assessment Type</span>
                                <span className="inline-flex">
                                  {sortBy === 'type-asc' ? (
                                    <ChevronUp className="w-3.5 h-3.5 text-indigo-600" />
                                  ) : sortBy === 'type-desc' ? (
                                    <ChevronDown className="w-3.5 h-3.5 text-indigo-600" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity" />
                                  )}
                                </span>
                              </div>
                            </th>
                            <th className="px-6 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Tags</th>
                            <th className="px-6 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Version</th>
                            <th 
                              onClick={() => handleSortHeader('date-uploaded')}
                              className="px-6 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider cursor-pointer hover:text-indigo-600 transition-colors select-none group"
                            >
                              <div className="flex items-center gap-1">
                                <span>Date Uploaded</span>
                                <span className="inline-flex">
                                  {sortBy === 'date-uploaded-asc' ? (
                                    <ChevronUp className="w-3.5 h-3.5 text-indigo-600" />
                                  ) : sortBy === 'date-uploaded-desc' ? (
                                    <ChevronDown className="w-3.5 h-3.5 text-indigo-600" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity" />
                                  )}
                                </span>
                              </div>
                            </th>
                            <th className="px-6 py-3"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {sortedPapers.map((paper) => (
                            <tr key={paper.id} className="hover:bg-slate-50/50 transition-colors">
                              <td className="px-6 py-4">
                                <div className="flex items-start gap-2.5">
                                  <span className={`px-1.5 py-0.5 text-[9px] font-bold rounded uppercase shrink-0 mt-0.5 select-none ${
                                    (paper.fileType || 'pdf') === 'pdf' ? 'bg-rose-50 text-rose-600 border border-rose-100' :
                                    (paper.fileType || 'pdf').startsWith('doc') ? 'bg-blue-50 text-blue-600 border border-blue-100' :
                                    'bg-slate-100 text-slate-600 border border-slate-200'
                                  }`}>
                                    {paper.fileType || 'pdf'}
                                  </span>
                                  <div>
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="font-semibold text-slate-900 leading-relaxed break-all">{paper.originalName}</span>
                                    </div>
                                    {paper.markingSchemeOriginalName && (
                                      <div className="text-xs text-slate-500 font-semibold mt-1 flex items-center gap-1.5">
                                        <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                        <span className="break-all">Scheme: {paper.markingSchemeOriginalName}</span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="px-6 py-4">
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 uppercase tracking-wide">
                                  {paper.assessmentSet || 'Set A'}
                                </span>
                              </td>
                              <td className="px-6 py-4">
                                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-100 uppercase tracking-wide">
                                  {paper.assessmentType}
                                </span>
                              </td>
                              <td className="px-6 py-4">
                                <div className="flex gap-1.5 flex-wrap">
                                  {paper.tags.map(tag => (
                                    <span key={tag} className="px-2 py-0.5 bg-slate-100 text-slate-600 text-[10px] font-bold rounded-md uppercase">
                                      {tag}
                                    </span>
                                  ))}
                                </div>
                              </td>
                              <td className="px-6 py-4 text-xs text-slate-600 font-medium">v{paper.versions?.length || 1}</td>
                              <td className="px-6 py-4 text-xs text-slate-500">
                                {format(new Date(paper.createdAt || paper.updatedAt), 'MMM dd, yyyy â€¢ HH:mm')}
                              </td>
                              <td className="px-6 py-4 text-right whitespace-nowrap">
                                <button
                                  onClick={() => handlePreviewPaper(paper.id)}
                                  className="text-slate-600 hover:text-indigo-600 font-bold text-xs hover:underline cursor-pointer mr-3 inline-flex items-center gap-1"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  View
                                </button>
                                <button
                                  onClick={() => setSelectedPaper(paper)}
                                  className="text-indigo-600 font-bold text-xs hover:underline cursor-pointer inline-flex items-center gap-1"
                                >
                                  <History className="w-3.5 h-3.5" />
                                  History
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {papers.length === 0 && (
                <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 shadow-sm">
                  <FileText className="mx-auto h-12 w-12 text-slate-300 mb-3" />
                  <h3 className="text-base font-bold text-slate-800">No Assessment Papers Found</h3>
                  <p className="text-xs text-slate-500 mt-1">Check back later or adjust your filters.</p>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Version Management Modal (Lecturer: Read-only) */}
      {selectedPaper && (
        <div className="relative z-10" aria-labelledby="modal-title" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm transition-opacity"></div>
          <div className="fixed inset-0 z-10 w-screen overflow-y-auto">
            <div className="flex min-h-full items-end justify-center p-4 text-center sm:items-center sm:p-0">
              <div className="relative transform overflow-hidden rounded-2xl bg-white text-left shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-2xl">
                <div className="border-b border-slate-100 px-6 py-4 flex items-center justify-between">
                  <h3 className="text-lg font-bold text-slate-900" id="modal-title">
                    Version History: {selectedPaper.originalName}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setSelectedPaper(null)}
                    className="text-slate-400 hover:text-slate-500 cursor-pointer"
                  >
                    <span className="sr-only">Close</span>
                    <X className="h-6 w-6" aria-hidden="true" />
                  </button>
                </div>

                {/* Tab selector inside modal */}
                <div className="px-6 border-b border-slate-100 bg-slate-50/50 flex">
                  <button
                    onClick={() => setModalActiveTab('versions')}
                    className={`px-4 py-3 text-xs font-bold border-b-2 transition-all cursor-pointer ${
                      modalActiveTab === 'versions'
                        ? 'border-indigo-600 text-indigo-600'
                        : 'border-transparent text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    Versions ({selectedPaper.versions.length})
                  </button>
                  <button
                    onClick={() => setModalActiveTab('audit')}
                    className={`px-4 py-3 text-xs font-bold border-b-2 transition-all cursor-pointer ${
                      modalActiveTab === 'audit'
                        ? 'border-indigo-600 text-indigo-600'
                        : 'border-transparent text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    Document Audit Trail ({paperAuditLogs.length})
                  </button>
                </div>
                
                <div className="px-6 py-6 max-h-[60vh] overflow-y-auto">
                  {modalActiveTab === 'versions' ? (
                    <div className="space-y-4">
                      <h4 className="text-sm font-bold text-slate-900 uppercase tracking-widest">Available Versions</h4>
                      <p className="text-xs text-slate-500">As a lecturer, you can view the complete publication history and download any specific historical version below.</p>
                      <div className="bg-slate-50 rounded-xl border border-slate-200 divide-y divide-slate-200">
                        {selectedPaper.versions.map((version, index) => {
                          const isLatest = index === selectedPaper.versions.length - 1;
                          return (
                            <div key={version.id} className="flex flex-col md:flex-row md:items-center justify-between gap-4 py-4 pl-4 pr-4">
                              <div className="flex items-center gap-3">
                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${isLatest ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-200 text-slate-600'}`}>
                                  v{index + 1}
                                </div>
                                <div>
                                  <p className="text-sm font-semibold text-slate-900">{version.originalName}</p>
                                  {version.markingSchemeOriginalName && (
                                    <p className="text-xs text-slate-500 font-semibold mt-0.5 flex items-center gap-1">
                                      <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                      Scheme: {version.markingSchemeOriginalName}
                                    </p>
                                  )}
                                  <p className="text-[10px] text-slate-400 mt-0.5">
                                    Uploaded on {format(new Date(version.uploadedAt), 'MMM dd, yyyy â€¢ HH:mm')}
                                  </p>
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  onClick={() => handleInitiateDownload(selectedPaper!, version.id, false)}
                                  className="text-indigo-600 hover:text-indigo-700 text-xs font-semibold flex items-center gap-1 cursor-pointer bg-indigo-50 px-2.5 py-1.5 rounded-lg border border-indigo-100"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  Paper
                                </button>
                                {version.markingSchemeFilename && (
                                  <button
                                    onClick={() => handleInitiateDownload(selectedPaper!, version.id, true)}
                                    className="text-emerald-600 hover:text-emerald-700 text-xs font-semibold flex items-center gap-1 cursor-pointer bg-emerald-50 px-2.5 py-1.5 rounded-lg border border-emerald-100"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                    Scheme
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        }).reverse()}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-bold text-slate-900 uppercase tracking-widest">Document Audit Trail</h4>
                        <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-bold uppercase tracking-wider font-mono">SECURE TRACE</span>
                      </div>
                      <p className="text-xs text-slate-500">Complete, tamper-proof system log of all download, viewing, upload, and reversion events for this document.</p>
                      
                      {paperAuditLogs.length === 0 ? (
                        <div className="p-12 text-center bg-slate-50 border border-slate-200 rounded-xl">
                          <AlertCircle className="mx-auto h-8 w-8 text-slate-400 mb-2" />
                          <p className="text-xs font-semibold text-slate-600">No security events logged for this document yet.</p>
                        </div>
                      ) : (
                        <div className="relative border-l border-slate-200 ml-3 pl-5 space-y-6 py-2">
                          {paperAuditLogs.map((log) => {
                            let iconColor = 'bg-slate-500';
                            if (log.action.includes('UPLOAD') || log.action.includes('VERSION')) iconColor = 'bg-indigo-600';
                            else if (log.action.includes('DELETE')) iconColor = 'bg-rose-600';
                            else if (log.action.includes('DOWNLOAD') || log.action.includes('VIEW')) iconColor = 'bg-emerald-600';
                            
                            return (
                              <div key={log.id} className="relative group">
                                <div className={`absolute -left-[25px] top-1.5 w-2.5 h-2.5 rounded-full ${iconColor} border-2 border-white ring-4 ring-slate-100`}></div>
                                
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                                  <span className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-bold uppercase tracking-wider w-max font-mono">
                                    {log.action}
                                  </span>
                                  <span className="text-[10px] text-slate-400 font-medium">
                                    {format(new Date(log.timestamp), 'MMM dd, yyyy â€¢ HH:mm:ss')}
                                  </span>
                                </div>
                                <p className="text-sm text-slate-800 font-medium mt-1.5 leading-relaxed">
                                  {log.details}
                                </p>
                                <p className="text-[10px] text-slate-400 font-bold mt-1 uppercase tracking-widest">
                                  User ID / Email: <span className="text-slate-600 select-all font-mono font-normal tracking-normal">{log.userId}</span>
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Profile Modal â€” shared component */}
      <ProfileModal
        user={user}
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        onUpdateUser={onUpdateUser || (() => {})}
      />

      {/* Content Preview Modal â€” shared component */}
      <PaperPreviewModal
        paper={previewPaper}
        user={user}
        activePreviewTab={activePreviewTab}
        previewMode={previewMode}
        selectedVersionId={selectedVersionId}
        onClose={() => { setPreviewPaper(null); setSelectedVersionId(undefined); }}
        onTabChange={setActivePreviewTab}
        onModeChange={setPreviewMode}
        onVersionSelect={setSelectedVersionId}
        onDownload={handleInitiateDownload}
      />

      {/* Loading Overlay */}
      {isPreviewLoading && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center">
          <div className="bg-white p-6 rounded-2xl shadow-xl flex flex-col items-center gap-3 border border-slate-200">
            <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">Parsing Document Content...</p>
          </div>
        </div>
      )}

      {/* Secure Download Confirmation Modal */}
      <DownloadConfirmModal
        data={downloadConfirmData}
        userId={user.id}
        onClose={() => setDownloadConfirmData(null)}
      />
    </div>
  );
}
