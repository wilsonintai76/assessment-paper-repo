import React, { useState, useEffect, useRef } from 'react';
import { User, Paper, AuditLog, Invitation, Course } from '../types';
import { ASSESSMENT_TYPES_LIST, AssessmentType, categorizeAssessments, getAssessmentPlural } from '../constants/assessments';
import { api, PaperSearchParams } from '../lib/api';
import { Search, Upload, FileText, Tag, Clock, Activity, Download, History, X, Trash2, RotateCcw, Filter, ChevronDown, ChevronUp, UserPlus, Users, Check, Mail, ExternalLink, Copy, Eye, Settings, AlertCircle, BookOpen, Plus, ShieldAlert, Info, Pencil } from 'lucide-react';
import { format } from 'date-fns';
import { FileUpload } from './FileUpload';
import { ProfileModal } from './ProfileModal';
import { PaperPreviewModal } from './PaperPreviewModal';
import { DownloadConfirmModal } from './DownloadConfirmModal';

interface CoordinatorDashboardProps {
  user: User;
  onLogout: () => void;
  onUpdateUser?: (user: User) => void;
}

export function CoordinatorDashboard({ user, onLogout, onUpdateUser }: CoordinatorDashboardProps) {
  const [activeTab, setActiveTab] = useState<'papers' | 'courses' | 'audit' | 'users'>('papers');
  
  // Papers state
  const [papers, setPapers] = useState<Paper[]>([]);
  const [searchParams, setSearchParams] = useState<PaperSearchParams>({ query: '' });
  
  // Courses state
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseSearch, setCourseSearch] = useState('');
  const [showAddCourseModal, setShowAddCourseModal] = useState(false);
  const [newCourseCode, setNewCourseCode] = useState('');
  const [newCourseTitle, setNewCourseTitle] = useState('');
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [editCode, setEditCode] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [courseError, setCourseError] = useState('');
  const [courseSuccess, setCourseSuccess] = useState('');
  const [isRegisteringCourse, setIsRegisteringCourse] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [sortBy, setSortBy] = useState<'date-desc' | 'date-asc' | 'name-asc' | 'name-desc' | 'version-count-desc' | 'file-type'>('date-desc');
  
  // Audit Logs state
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  
  // Users & Invitations state
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [inviteName, setInviteName] = useState('');
  const [inviting, setInviting] = useState(false);
  const [inviteSuccess, setInviteSuccess] = useState('');
  const [inviteError, setInviteError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Profile Settings (managed by shared ProfileModal)
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  // Edit User (admin)
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserEmail, setEditUserEmail] = useState('');
  const [editUserPassword, setEditUserPassword] = useState('');
  const [userEditError, setUserEditError] = useState('');
  const [userEditSuccess, setUserEditSuccess] = useState('');
  const [isEditingUser, setIsEditingUser] = useState(false);
  
  // Upload State
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const markingSchemeInputRef = useRef<HTMLInputElement>(null);
  const [tagsInput, setTagsInput] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedMarkingSchemeFile, setSelectedMarkingSchemeFile] = useState<File | null>(null);
  const [assessmentType, setAssessmentType] = useState<AssessmentType>('QUIZ');
  const [assessmentSet, setAssessmentSet] = useState<string>('Set A');
  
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

  // Delete Confirmation Modal State
  const [paperToDelete, setPaperToDelete] = useState<Paper | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  // Version History Modal State
  const [selectedPaper, setSelectedPaper] = useState<Paper | null>(null);
  const [paperAuditLogs, setPaperAuditLogs] = useState<AuditLog[]>([]);
  const [modalActiveTab, setModalActiveTab] = useState<'versions' | 'audit'>('versions');
  const [versionAssessmentType, setVersionAssessmentType] = useState<AssessmentType>('QUIZ');
  const [versionAssessmentSet, setVersionAssessmentSet] = useState<string>('Set A');

  // Selected Type Tab filter
  const [selectedTypeTab, setSelectedTypeTab] = useState<string>('ALL');

  useEffect(() => {
    if (selectedPaper) {
      setVersionAssessmentType(selectedPaper.assessmentType || 'QUIZ');
      setVersionAssessmentSet(selectedPaper.assessmentSet || 'Set A');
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
  
  const fetchAuditLogs = async () => {
    try {
      const data = await api.getAuditLogs();
      setAuditLogs(data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchUsers = async () => {
    try {
      const data = await api.getUsers();
      setUsers(data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchInvitations = async () => {
    try {
      const data = await api.getInvitations();
      setInvitations(data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchCourses = async () => {
    try {
      const data = await api.getCourses();
      setCourses(data);
    } catch (e) {
      console.error('Failed to load courses', e);
    }
  };

  useEffect(() => {
    fetchUsers();
    fetchCourses();
  }, []);

  useEffect(() => {
    if (activeTab === 'papers') {
      const delayDebounceFn = setTimeout(() => {
        fetchPapers();
      }, 300);
      return () => clearTimeout(delayDebounceFn);
    } else if (activeTab === 'courses') {
      fetchCourses();
    } else if (activeTab === 'audit') {
      fetchAuditLogs();
    } else if (activeTab === 'users') {
      fetchUsers();
      fetchInvitations();
    }
  }, [searchParams, activeTab]);

  const handleFilterChange = (key: keyof PaperSearchParams, value: string) => {
    setSearchParams(prev => ({ ...prev, [key]: value }));
  };

  const [selectedVersionMarkingSchemeFile, setSelectedVersionMarkingSchemeFile] = useState<File | null>(null);
  const versionMarkingSchemeInputRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;
    
    setIsUploading(true);
    setUploadProgress(0);
    try {
      const tags = tagsInput.split(',').map(t => t.trim()).filter(t => t);
      await api.uploadPaper(
        selectedFile, 
        user.id, 
        tags, 
        undefined, 
        assessmentType, 
        assessmentSet, 
        selectedMarkingSchemeFile || undefined,
        setUploadProgress
      );
      setSelectedFile(null);
      setSelectedMarkingSchemeFile(null);
      setTagsInput('');
      setAssessmentType('QUIZ');
      setAssessmentSet('Set A');
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (markingSchemeInputRef.current) markingSchemeInputRef.current.value = '';
      fetchPapers();
    } catch (error) {
      console.error('Upload failed', error);
      alert('Upload failed');
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };
  
  const handleUpdateVersion = async (e: React.FormEvent, paperId: string) => {
    e.preventDefault();
    if (!selectedFile) return;
    
    setIsUploading(true);
    setUploadProgress(0);
    try {
      const tags = tagsInput.split(',').map(t => t.trim()).filter(t => t);
      await api.uploadPaper(
        selectedFile, 
        user.id, 
        tags, 
        paperId, 
        versionAssessmentType, 
        versionAssessmentSet, 
        selectedVersionMarkingSchemeFile || undefined,
        setUploadProgress
      );
      setSelectedFile(null);
      setSelectedVersionMarkingSchemeFile(null);
      setTagsInput('');
      setSelectedPaper(null); // Close modal
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (versionMarkingSchemeInputRef.current) versionMarkingSchemeInputRef.current.value = '';
      fetchPapers();
    } catch (error) {
      console.error('Update failed', error);
      alert('Update failed');
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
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

  const handleDelete = (paper: Paper) => {
    setPaperToDelete(paper);
    setDeleteConfirmText('');
  };

  const confirmDeletePaper = async () => {
    if (!paperToDelete) return;
    if (deleteConfirmText !== 'DELETE') return;

    setIsDeleting(true);
    try {
      await api.deletePaper(paperToDelete.id, user.id);
      setPaperToDelete(null);
      setDeleteConfirmText('');
      fetchPapers();
    } catch (e) {
      console.error('Delete failed', e);
      alert('Failed to delete paper.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleRevert = async (paperId: string, versionId: string) => {
    if (window.confirm('Are you sure you want to revert to this version? This will create a new version based on it.')) {
      try {
        await api.revertVersion(paperId, versionId, user.id);
        setSelectedPaper(null);
        fetchPapers();
      } catch (e) {
        console.error('Revert failed', e);
        alert('Failed to revert version.');
      }
    }
  };

  const handleCreateInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteName.trim()) {
      setInviteError('Name is required.');
      return;
    }
    setInviting(true);
    setInviteError('');
    setInviteSuccess('');
    try {
      const invite = await api.createInvitation(inviteName.trim(), user.id);
      setInviteSuccess(invite.id);
      setInviteName('');
      fetchInvitations();
    } catch (err: any) {
      setInviteError('Failed to create invitation: ' + err.message);
    } finally {
      setInviting(false);
    }
  };

  const handleChangeUserRole = async (targetUserId: string, newRole: 'coordinator' | 'lecturer') => {
    try {
      await api.changeUserRole(targetUserId, newRole, user.id);
      fetchUsers();
    } catch (err: any) {
      alert('Failed to update user role: ' + err.message);
    }
  };

  const copyInviteLink = (tokenId: string) => {
    navigator.clipboard.writeText(tokenId);
    setCopiedId(tokenId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const sortedPapers = [...papers].sort((a, b) => {
    if (sortBy === 'date-desc') return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    if (sortBy === 'date-asc') return new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
    if (sortBy === 'name-asc') return a.originalName.localeCompare(b.originalName);
    if (sortBy === 'name-desc') return b.originalName.localeCompare(a.originalName);
    if (sortBy === 'version-count-desc') return b.versions.length - a.versions.length;
    if (sortBy === 'file-type') {
      const extA = (a.fileType || 'pdf').toLowerCase();
      const extB = (b.fileType || 'pdf').toLowerCase();
      return extA.localeCompare(extB);
    }
    return 0;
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
          {activeTab === 'papers' && (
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
          )}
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

      {showFilters && activeTab === 'papers' && (
        <div className="bg-white border-b border-slate-200 px-8 py-4 shrink-0 shadow-sm z-10">
          <div className="max-w-5xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
          </div>
        </div>
      )}

      <div className="flex flex-1 overflow-hidden">
        <aside className="w-64 bg-slate-50 border-r border-slate-200 flex-col p-6 shrink-0 max-md:hidden md:flex">
          <div className="space-y-1 mb-8">
            <div className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">Main Menu</div>
            <button
              onClick={() => setActiveTab('papers')}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl font-medium cursor-pointer ${
                activeTab === 'papers' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <FileText className="w-5 h-5" />
              Repository
            </button>
            <button
              onClick={() => setActiveTab('users')}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl font-medium cursor-pointer ${
                activeTab === 'users' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Users className="w-5 h-5" />
              Users & Invites
            </button>
            <button
              onClick={() => setActiveTab('courses')}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl font-medium cursor-pointer ${
                activeTab === 'courses' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <BookOpen className="w-5 h-5" />
              Course Registry
            </button>
            <button
              onClick={() => setActiveTab('audit')}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl font-medium cursor-pointer ${
                activeTab === 'audit' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <History className="w-5 h-5" />
              Audit Logs
            </button>
          </div>
        </aside>

        <main className="flex-1 p-8 overflow-y-auto">
          <header className="flex justify-between items-end mb-8">
            <div>
              <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
                {activeTab === 'papers' ? 'Assessment Repository' : activeTab === 'courses' ? 'Course Registry' : activeTab === 'audit' ? 'Audit Logs' : 'Users & Invitations'}
              </h1>
              <p className="text-slate-500 mt-1">
                {activeTab === 'papers' ? 'Manage, version, and secure academic examination materials.' : activeTab === 'courses' ? 'Register and manage official course codes and titles to maintain consistent assessment indexing.' : activeTab === 'audit' ? 'Track activity across the repository.' : 'Invite new lecturers and manage existing user roles.'}
              </p>
            </div>
            {activeTab === 'papers' && (
              <button 
                onClick={() => {
                  const uploadForm = document.getElementById('upload-form');
                  if (uploadForm) {
                    uploadForm.scrollIntoView({ behavior: 'smooth' });
                  }
                }}
                className="bg-indigo-600 text-white px-6 py-3 rounded-xl font-semibold shadow-lg shadow-indigo-200 flex items-center gap-2 hover:bg-indigo-700 cursor-pointer"
              >
                <Upload className="w-5 h-5" />
                Upload New Document
              </button>
            )}
            {activeTab === 'courses' && (
              <button 
                onClick={() => {
                  setShowAddCourseModal(true);
                  setCourseError('');
                  setCourseSuccess('');
                  setNewCourseCode('');
                  setNewCourseTitle('');
                }}
                className="bg-indigo-600 text-white px-6 py-3 rounded-xl font-semibold shadow-lg shadow-indigo-200 flex items-center gap-2 hover:bg-indigo-700 cursor-pointer text-sm"
              >
                <Plus className="w-4 h-4" />
                Register New Course
              </button>
            )}
          </header>

          {activeTab === 'papers' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              <div className="xl:col-span-8 space-y-6">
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
                      <span className="text-sm font-semibold text-slate-600">
                        Total Assessments Loaded: <strong className="text-slate-900">{papers.length}</strong>
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Sort By</span>
                        <select
                          value={sortBy}
                          onChange={(e) => setSortBy(e.target.value as any)}
                          className="bg-slate-50 border border-slate-200 rounded-lg py-1 px-2.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-indigo-500 cursor-pointer"
                        >
                          <option value="date-desc">Newest Modified</option>
                          <option value="date-asc">Oldest Modified</option>
                          <option value="name-asc">Title (A-Z)</option>
                          <option value="name-desc">Title (Z-A)</option>
                          <option value="version-count-desc">Highest Versions</option>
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
                          onClick={() => setSelectedTypeTab(tab.id)}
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

                    {/* Grouped Lists */}
                    {ASSESSMENT_TYPES_LIST.map((type) => {
                      if (selectedTypeTab !== 'ALL' && selectedTypeTab !== type) return null;
                      const sortedCategorized = categorizeAssessments(sortedPapers);
                      const groupPapers = sortedCategorized[type];

                      if (selectedTypeTab !== 'ALL' && groupPapers.length === 0) {
                        return (
                          <div key={type} className="bg-white p-12 text-center rounded-2xl border border-slate-200 shadow-sm">
                            <FileText className="mx-auto h-12 w-12 text-slate-300 mb-3" />
                            <h3 className="text-base font-bold text-slate-800">No {getAssessmentPlural(type).toLowerCase()} uploaded yet</h3>
                            <p className="text-xs text-slate-500 mt-1">Coordinators can upload secure {type} sets using the panel on the right.</p>
                          </div>
                        );
                      }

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
                                  <th className="px-6 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Document Name</th>
                                  <th className="px-6 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Set</th>
                                  <th className="px-6 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Tags</th>
                                  <th className="px-6 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Version</th>
                                  <th className="px-6 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Modified</th>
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
                                        onClick={() => {
                                          setSelectedPaper(paper);
                                          setTagsInput(paper.tags.join(', '));
                                        }}
                                        className="text-slate-400 hover:text-indigo-600 cursor-pointer inline-block align-middle"
                                        title="Version History"
                                      >
                                        <History className="w-4 h-4" />
                                      </button>
                                      <button
                                        onClick={() => handleDelete(paper)}
                                        className="ml-3 text-slate-400 hover:text-red-600 cursor-pointer inline-block align-middle"
                                        title="Delete Paper"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      );
                    })}

                    {papers.length === 0 && (
                      <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 shadow-sm">
                        <FileText className="mx-auto h-12 w-12 text-slate-300 mb-3" />
                        <h3 className="text-base font-bold text-slate-800">No Assessment Papers Found</h3>
                        <p className="text-xs text-slate-500 mt-1">Start by uploading a document in the panel to the right.</p>
                      </div>
                    )}
                  </div>
              )}
            </div>
              
              <div className="xl:col-span-4">
                <div id="upload-form" className="sticky top-8">
                  <FileUpload 
                    user={user}
                    onUploadSuccess={() => {
                      fetchPapers();
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'courses' && (
            <div className="space-y-6">
              {/* Search and Action Bar */}
              <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
                <div className="relative w-full md:w-96">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                    <Search className="h-4 w-4 text-slate-400" />
                  </span>
                  <input
                    type="text"
                    value={courseSearch}
                    onChange={(e) => setCourseSearch(e.target.value)}
                    placeholder="Search courses by code or title..."
                    className="block w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:bg-white focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-slate-900"
                  />
                  {courseSearch && (
                    <button
                      onClick={() => setCourseSearch('')}
                      className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 bg-transparent border-0"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
                
                <div className="text-xs text-slate-500 font-medium">
                  Showing {
                    courses.filter(c => 
                      c.code.toLowerCase().includes(courseSearch.toLowerCase()) || 
                      c.title.toLowerCase().includes(courseSearch.toLowerCase())
                    ).length
                  } of {courses.length} courses
                </div>
              </div>

              {/* Courses Table */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50/50 border-b border-slate-200">
                        <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Course Code</th>
                        <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Course Title</th>
                        <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-center">Papers</th>
                        <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {courses
                        .filter(c => 
                          c.code.toLowerCase().includes(courseSearch.toLowerCase()) || 
                          c.title.toLowerCase().includes(courseSearch.toLowerCase())
                        )
                        .map((course) => {
                          const paperCount = papers.filter(p => p.courseCode?.trim().toUpperCase() === course.code.trim().toUpperCase()).length;
                          return (
                            <tr key={course.id} className="hover:bg-slate-50/50 transition-colors">
                              <td className="px-6 py-5">
                                <span className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-700 font-mono tracking-wider border border-indigo-100">
                                  {course.code}
                                </span>
                              </td>
                              <td className="px-6 py-5">
                                <div className="text-sm font-semibold text-slate-950">{course.title}</div>
                              </td>
                              <td className="px-6 py-5 text-center">
                                <span className={`inline-flex items-center justify-center px-2.5 py-1 rounded-full text-xs font-bold ${
                                  paperCount > 0 ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-slate-100 text-slate-500'
                                }`}>
                                  {paperCount} {paperCount === 1 ? 'paper' : 'papers'}
                                </span>
                              </td>
                              <td className="px-6 py-5 text-right text-xs font-medium">
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    onClick={() => {
                                      setEditingCourse(course);
                                      setEditCode(course.code);
                                      setEditTitle(course.title);
                                      setCourseError('');
                                      setCourseSuccess('');
                                    }}
                                    className="text-indigo-600 hover:text-indigo-900 font-semibold inline-flex items-center gap-1 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-lg transition-colors cursor-pointer border-0"
                                  >
                                    <Pencil className="w-3.5 h-3.5" /> Edit
                                  </button>
                                  <button
                                    onClick={async () => {
                                      if (confirm(`Are you sure you want to delete ${course.code}?\nPapers with this code will remain but will no longer reference an active registered course.`)) {
                                        try {
                                          await api.deleteCourse(course.id, user.id);
                                          setCourses(prev => prev.filter(c => c.id !== course.id));
                                        } catch (err: any) {
                                          alert(err.message || 'Failed to delete course.');
                                        }
                                      }
                                    }}
                                    className="text-rose-600 hover:text-rose-900 font-semibold inline-flex items-center gap-1 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 rounded-lg transition-colors cursor-pointer border-0"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" /> Delete
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      {courses.filter(c => 
                        c.code.toLowerCase().includes(courseSearch.toLowerCase()) || 
                        c.title.toLowerCase().includes(courseSearch.toLowerCase())
                      ).length === 0 && (
                        <tr>
                          <td colSpan={4} className="p-12 text-center text-sm text-slate-500">
                            <BookOpen className="mx-auto h-12 w-12 text-slate-300 mb-3 animate-pulse" />
                            <h4 className="text-slate-700 font-bold">No registered courses found</h4>
                            <p className="text-xs text-slate-400 mt-1">Try another search or register a new course.</p>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'audit' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/50 border-b border-slate-200">
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Timestamp</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Action</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">User ID</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-8 text-center text-sm text-slate-500">No audit logs found.</td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-6 py-5 text-sm text-slate-500">
                          {format(new Date(log.timestamp), 'MMM dd, yyyy HH:mm:ss')}
                        </td>
                        <td className="px-6 py-5 text-sm font-semibold text-slate-900">{log.action}</td>
                        <td className="px-6 py-5 text-sm text-slate-600">{log.userId}</td>
                        <td className="px-6 py-5 text-sm text-slate-600">{log.details}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'users' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-8 space-y-8">
                {/* Active Users Table */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">User Repository</h2>
                      <p className="text-xs text-slate-500 mt-1">Manage platform authorization and assign roles dynamically.</p>
                    </div>
                    <span className="bg-indigo-50 text-indigo-700 text-xs font-bold px-2.5 py-1 rounded-full uppercase">
                      {users.length} Users
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50/50 border-b border-slate-200">
                          <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">User Details</th>
                          <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Role Permissions</th>
                          <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Status</th>
                          <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {users.map((u) => (
                          <tr key={u.id} className="hover:bg-slate-50/50 transition-colors">
                            <td className="px-6 py-5">
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 bg-slate-100 text-slate-700 font-bold text-sm rounded-full flex items-center justify-center">
                                  {u.name.charAt(0).toUpperCase()}
                                </div>
                                <div>
                                  <div className="font-semibold text-slate-950">{u.name}</div>
                                  <div className="text-xs text-slate-500 font-medium">{u.email || 'No email associated'}</div>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-5">
                              {u.id === user.id ? (
                                <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 border border-indigo-100 px-2.5 py-1 rounded-lg">
                                  {u.role.toUpperCase()} (You)
                                </span>
                              ) : (
                                <select
                                  value={u.role}
                                  onChange={(e) => handleChangeUserRole(u.id, e.target.value as any)}
                                  className="bg-slate-50 border border-slate-200 rounded-lg py-1 px-2.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-indigo-500 cursor-pointer"
                                >
                                  <option value="lecturer">Lecturer</option>
                                  <option value="coordinator">Coordinator</option>
                                </select>
                              )}
                            </td>
                            <td className="px-6 py-5">
                              {u.email ? (
                                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-emerald-700">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                  Active
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-amber-700">
                                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                                  Pending Setup
                                </span>
                              )}
                            </td>
                            <td className="px-6 py-5 text-right text-xs font-medium">
                              {u.id === user.id ? (
                                <span className="text-slate-400 text-xs italic">Current User</span>
                              ) : (
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    onClick={() => {
                                      setEditingUser(u);
                                      setEditUserName(u.name);
                                      setEditUserEmail(u.email || '');
                                      setEditUserPassword('');
                                      setUserEditError('');
                                      setUserEditSuccess('');
                                    }}
                                    className="text-indigo-600 hover:text-indigo-900 font-semibold inline-flex items-center gap-1 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-lg transition-colors cursor-pointer border-0"
                                  >
                                    <Pencil className="w-3.5 h-3.5" /> Edit
                                  </button>
                                  <button
                                    onClick={async () => {
                                      if (confirm(`Are you sure you want to delete ${u.name}?\nThis will remove the user account and all associated audit logs. Papers uploaded by this user will remain but be marked as "deleted-user".`)) {
                                        try {
                                          await api.deleteUser(u.id, user.id);
                                          setUsers(prev => prev.filter(x => x.id !== u.id));
                                        } catch (err: any) {
                                          alert(err.message || 'Failed to delete user.');
                                        }
                                      }
                                    }}
                                    className="text-rose-600 hover:text-rose-900 font-semibold inline-flex items-center gap-1 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 rounded-lg transition-colors cursor-pointer border-0"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" /> Delete
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Sent Invitations Table */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">Pending & History Invitations</h2>
                      <p className="text-xs text-slate-500 mt-1">Invitations sent to lecturers. Simulate or share access link.</p>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50/50 border-b border-slate-200">
                          <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Lecturer / Candidate</th>
                          <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Status</th>
                          <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Created</th>
                          <th className="px-6 py-4"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {invitations.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="p-8 text-center text-sm text-slate-500">No invitations created yet.</td>
                          </tr>
                        ) : (
                          invitations.map((invite) => {
                            const isAccepted = invite.status === 'accepted';
                            const displayEmail = isAccepted
                              ? invite.email
                              : 'Awaiting activation';
                            return (
                              <tr key={invite.id} className="hover:bg-slate-50/50 transition-colors">
                                <td className="px-6 py-5">
                                  <div>
                                    <div className="font-semibold text-slate-950">{invite.name}</div>
                                    <div className={`text-xs font-medium ${isAccepted ? 'text-slate-500' : 'text-amber-600 italic'}`}>{displayEmail}</div>
                                  </div>
                                </td>
                                <td className="px-6 py-5">
                                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${
                                    isAccepted 
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' 
                                      : 'bg-amber-50 text-amber-700 border border-amber-100'
                                  }`}>
                                    {invite.status}
                                  </span>
                                </td>
                                <td className="px-6 py-5 text-xs text-slate-500 font-medium">
                                  {format(new Date(invite.createdAt), 'MMM dd, yyyy')}
                                </td>
                                <td className="px-6 py-5 text-right whitespace-nowrap">
                                  <div className="flex items-center justify-end gap-2">
                                    {!isAccepted && (
                                      <>
                                        <button
                                          onClick={() => copyInviteLink(invite.id)}
                                          className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-2.5 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer"
                                          title="Copy signup link"
                                        >
                                          {copiedId === invite.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                          {copiedId === invite.id ? 'Copied!' : 'Copy Link'}
                                        </button>
                                        <button
                                          onClick={() => {
                                            if (window.confirm('This will logout current account to accept the invitation immediately. Continue?')) {
                                              onLogout();
                                              window.location.hash = `#invite=${invite.id}`;
                                            }
                                          }}
                                          className="text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-2.5 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer"
                                          title="Join instantly"
                                        >
                                          <ExternalLink className="w-3.5 h-3.5" />
                                          Simulate Accept
                                        </button>
                                      </>
                                    )}
                                    <button
                                      onClick={async () => {
                                        if (confirm(`Delete invitation for ${invite.name}?${invite.status === 'pending' ? ' The pending user account will also be removed.' : ''}`)) {
                                          try {
                                            await api.deleteInvitation(invite.id, user.id);
                                            setInvitations(prev => prev.filter(i => i.id !== invite.id));
                                          } catch (err: any) {
                                            alert(err.message || 'Failed to delete invitation.');
                                          }
                                        }
                                      }}
                                      className="text-rose-600 hover:text-rose-900 font-semibold text-xs inline-flex items-center gap-1 bg-rose-50 hover:bg-rose-100 px-2 py-1 rounded-lg transition-colors cursor-pointer border-0"
                                      title="Delete invitation"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          }).reverse())}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Sidebar Action Block: Create Invite */}
              <div className="lg:col-span-4">
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm sticky top-8">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4 block">Generate Invitation Token</span>

                  <form onSubmit={handleCreateInvitation} className="space-y-4">
                    <div>
                      <label htmlFor="invite-name" className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Lecturer Name</label>
                      <input
                        type="text"
                        id="invite-name"
                        value={inviteName}
                        onChange={(e) => setInviteName(e.target.value)}
                        placeholder="e.g. Dr. Sarah Connor"
                        required
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3 text-sm focus:outline-none focus:border-indigo-500 focus:bg-white"
                      />
                    </div>

                    {inviteSuccess && (
                      <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2">
                        <p className="text-xs text-emerald-800 font-semibold">Token generated — copy and share:</p>
                        <div className="flex items-center gap-2">
                          <code className="flex-1 bg-white border border-emerald-200 rounded-lg px-3 py-2 text-sm font-mono text-emerald-800 select-all break-all">{inviteSuccess}</code>
                          <button
                            type="button"
                            onClick={() => { navigator.clipboard.writeText(inviteSuccess); setCopiedId('invite'); setTimeout(() => setCopiedId(null), 2000); }}
                            className="shrink-0 p-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg cursor-pointer transition-colors"
                            title="Copy token"
                          >
                            {copiedId === 'invite' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                    )}

                    {inviteError && (
                      <div className="p-3 bg-red-50 border border-red-150 rounded-xl text-xs text-red-800 font-semibold leading-relaxed">
                        {inviteError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={inviting}
                      className="w-full mt-2 bg-indigo-600 text-white py-3 rounded-xl font-semibold shadow-lg shadow-indigo-100 hover:bg-indigo-700 disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                    >
                      <UserPlus className="w-4 h-4" />
                      {inviting ? 'Generating...' : 'Generate Token'}
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Version Management Modal */}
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
                    onClick={() => {
                      setSelectedPaper(null);
                      setSelectedFile(null);
                    }}
                    className="text-slate-400 hover:text-slate-500"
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
                    <div>
                      <div className="space-y-4">
                        <h4 className="text-sm font-bold text-slate-900 uppercase tracking-widest">Previous Versions</h4>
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
                                  {!isLatest && (
                                    <button
                                      onClick={() => handleRevert(selectedPaper.id, version.id)}
                                      className="text-amber-600 hover:text-amber-700 text-xs font-semibold flex items-center gap-1 cursor-pointer bg-amber-50 px-2 py-1 rounded-lg border border-amber-100"
                                      title="Revert to this version"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" />
                                      Revert
                                    </button>
                                  )}
                                  <button
                                    onClick={() => handleInitiateDownload(selectedPaper, version.id)}
                                    className="text-indigo-600 hover:text-indigo-700 text-xs font-semibold flex items-center gap-1 cursor-pointer bg-indigo-50 px-2.5 py-1.5 rounded-lg border border-indigo-100"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                    Paper
                                  </button>
                                  {version.markingSchemeFilename && (
                                    <button
                                      onClick={() => handleInitiateDownload(selectedPaper, version.id, true)}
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

                      <div className="mt-8 pt-6 border-t border-slate-100">
                        <h4 className="text-sm font-bold text-slate-900 uppercase tracking-widest mb-4">Upload New Version</h4>
                        <form onSubmit={(e) => handleUpdateVersion(e, selectedPaper.id)} className="space-y-4">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Question Paper *</label>
                              <input
                                type="file"
                                accept="application/pdf,.doc,.docx,.zip"
                                required
                                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                                className="block w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-3 file:rounded-xl file:border file:border-slate-200 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Marking Scheme (Optional)</label>
                              <input
                                type="file"
                                accept="application/pdf,.doc,.docx,.zip"
                                ref={versionMarkingSchemeInputRef}
                                onChange={(e) => setSelectedVersionMarkingSchemeFile(e.target.files?.[0] || null)}
                                className="block w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-3 file:rounded-xl file:border file:border-slate-200 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <label htmlFor="versionAssessmentType" className="block text-sm font-semibold text-slate-700">Assessment Type</label>
                              <select
                                id="versionAssessmentType"
                                value={versionAssessmentType}
                                onChange={(e) => setVersionAssessmentType(e.target.value as any)}
                                className="mt-2 block w-full rounded-xl border border-slate-200 py-2.5 px-3 text-slate-900 shadow-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 sm:text-sm bg-white"
                              >
                                {ASSESSMENT_TYPES_LIST.map((type) => (
                                  <option key={type} value={type}>{type}</option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label htmlFor="versionAssessmentSet" className="block text-sm font-semibold text-slate-700">Assessment Set</label>
                              <input
                                type="text"
                                id="versionAssessmentSet"
                                value={versionAssessmentSet}
                                onChange={(e) => setVersionAssessmentSet(e.target.value)}
                                placeholder="e.g. Set A"
                                required
                                className="mt-2 block w-full rounded-xl border border-slate-200 py-2.5 px-3 text-slate-900 shadow-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 sm:text-sm"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="block text-sm font-semibold text-slate-700">Update Tags</label>
                            <input
                              type="text"
                              value={tagsInput}
                              onChange={(e) => setTagsInput(e.target.value)}
                              className="mt-2 block w-full rounded-xl border border-slate-200 py-2.5 px-3 text-slate-900 shadow-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 sm:text-sm"
                            />
                          </div>
                          {isUploading && (
                            <div className="mt-4 p-4 bg-indigo-50/50 border border-indigo-100 rounded-xl space-y-2 text-left">
                              <div className="flex justify-between items-center">
                                <span className="text-xs font-bold text-indigo-700 animate-pulse">Uploading New Version...</span>
                                <span className="text-xs font-mono font-bold text-indigo-600">{uploadProgress}%</span>
                              </div>
                              <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                                <div 
                                  className="bg-indigo-600 h-full rounded-full transition-all duration-300 ease-out"
                                  style={{ width: `${uploadProgress}%` }}
                                ></div>
                              </div>
                              <p className="text-[10px] text-slate-500 font-medium">Please do not close this window while the files are being uploaded.</p>
                            </div>
                          )}
                          <button
                            type="submit"
                            disabled={isUploading || !selectedFile}
                            className="flex w-full justify-center rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-200 hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                          >
                            {isUploading ? 'Uploading...' : 'Upload New Version'}
                          </button>
                        </form>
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

      {/* Edit User Modal (admin) */}
      {editingUser && (
        <div className="relative z-40" aria-labelledby="edit-user-modal-title" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm transition-opacity"></div>
          <div className="fixed inset-0 z-40 w-screen overflow-y-auto">
            <div className="flex min-h-full items-end justify-center p-4 text-center sm:items-center sm:p-0">
              <div className="relative transform overflow-hidden rounded-2xl bg-white text-left shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-md border border-slate-200">
                <div className="border-b border-slate-100 px-6 py-4 flex items-center justify-between bg-slate-50">
                  <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2" id="edit-user-modal-title">
                    <Pencil className="w-5 h-5 text-amber-600" />
                    <span>Edit User: {editingUser.name}</span>
                  </h3>
                  <button type="button" onClick={() => { setEditingUser(null); setUserEditError(''); setUserEditSuccess(''); }}
                    className="text-slate-400 hover:text-slate-500 cursor-pointer">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                  </button>
                </div>

                <form onSubmit={async (e) => {
                  e.preventDefault();
                  if (!editUserName.trim() || !editUserEmail.trim()) {
                    setUserEditError('Name and email are required.');
                    return;
                  }
                  if (editUserPassword && editUserPassword.length < 6) {
                    setUserEditError('Password must be at least 6 characters.');
                    return;
                  }
                  setIsEditingUser(true);
                  setUserEditError('');
                  setUserEditSuccess('');
                  try {
                    const updated = await api.updateProfile(
                      editingUser.id, editUserName.trim(), editUserEmail.trim(),
                      editUserPassword || undefined
                    );
                    setUsers(prev => prev.map(u => u.id === updated.id ? updated : u));
                    setUserEditSuccess('User updated successfully!');
                    setTimeout(() => { setEditingUser(null); setUserEditSuccess(''); }, 1200);
                  } catch (err: any) {
                    setUserEditError(err.message || 'Failed to update user.');
                  } finally {
                    setIsEditingUser(false);
                  }
                }} className="px-6 py-6 space-y-4">
                  <div>
                    <label htmlFor="edit-user-name" className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Display Name</label>
                    <input type="text" id="edit-user-name" required value={editUserName}
                      onChange={(e) => setEditUserName(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3 text-sm focus:outline-none focus:border-amber-500 focus:bg-white" />
                  </div>
                  <div>
                    <label htmlFor="edit-user-email" className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Email Address</label>
                    <input type="email" id="edit-user-email" required value={editUserEmail}
                      onChange={(e) => setEditUserEmail(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3 text-sm focus:outline-none focus:border-amber-500 focus:bg-white" />
                  </div>
                  <hr className="border-slate-100 my-4" />
                  <div className="space-y-1">
                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Reset Password</h4>
                    <p className="text-[10px] text-slate-400">Leave blank to keep current password.</p>
                  </div>
                  <div>
                    <label htmlFor="edit-user-pass" className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">New Password</label>
                    <input type="password" id="edit-user-pass" placeholder="Min 6 characters" value={editUserPassword}
                      onChange={(e) => setEditUserPassword(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3 text-sm focus:outline-none focus:border-amber-500 focus:bg-white" />
                  </div>
                  {userEditSuccess && (
                    <div className="p-3 bg-emerald-50 border border-emerald-150 rounded-xl text-xs text-emerald-800 font-semibold">{userEditSuccess}</div>
                  )}
                  {userEditError && (
                    <div className="p-3 bg-red-50 border border-red-150 rounded-xl text-xs text-red-800 font-semibold">{userEditError}</div>
                  )}
                  <div className="flex gap-3 justify-end pt-2">
                    <button type="button" onClick={() => { setEditingUser(null); setUserEditError(''); setUserEditSuccess(''); }}
                      className="px-4 py-2 text-sm font-semibold text-slate-600 hover:text-slate-800 border border-slate-200 rounded-xl cursor-pointer">Cancel</button>
                    <button type="submit" disabled={isEditingUser}
                      className="px-5 py-2 bg-amber-600 text-white text-sm font-semibold rounded-xl hover:bg-amber-700 disabled:opacity-50 cursor-pointer">
                      {isEditingUser ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </form>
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

      {/* Delete Confirmation Modal */}
      {paperToDelete && (
        <div className="relative z-50" aria-labelledby="delete-modal-title" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm transition-opacity"></div>
          <div className="fixed inset-0 z-50 w-screen overflow-y-auto">
            <div className="flex min-h-full items-end justify-center p-4 text-center sm:items-center sm:p-0">
              <div className="relative transform overflow-hidden rounded-2xl bg-white text-left shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-md border border-slate-200">
                <div className="p-6">
                  <div className="flex items-center gap-3 text-red-600 mb-4">
                    <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center shrink-0">
                      <Trash2 className="w-5 h-5 text-red-600" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-slate-900" id="delete-modal-title">
                        Delete Assessment Paper?
                      </h3>
                      <p className="text-xs text-slate-500 font-semibold mt-0.5">This action cannot be undone.</p>
                    </div>
                  </div>

                  <div className="space-y-4 bg-slate-50 p-4 rounded-xl border border-slate-200 mb-6">
                    <div>
                      <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Assessment Name</span>
                      <span className="text-sm font-bold text-slate-800 break-all">{paperToDelete.originalName}</span>
                    </div>
                    {paperToDelete.markingSchemeOriginalName ? (
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                          <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                          Associated Marking Scheme
                        </span>
                        <span className="text-sm font-bold text-slate-800 break-all">{paperToDelete.markingSchemeOriginalName}</span>
                        <p className="text-[11px] text-amber-600 font-semibold mt-1">
                          âš ï¸ The associated marking scheme will be deleted along with the paper.
                        </p>
                      </div>
                    ) : (
                      <div>
                        <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Associated Marking Scheme</span>
                        <span className="text-xs font-semibold text-slate-500">No marking scheme uploaded for this paper</span>
                      </div>
                    )}
                    <div className="text-[11px] text-slate-500 leading-normal border-t border-slate-200 pt-3 font-medium">
                      Deleting this assessment will permanently remove all of its historical versions (<span className="font-bold text-slate-700">{paperToDelete.versions.length} versions</span>) and text extractions from the secure vault.
                    </div>
                  </div>

                  <div className="space-y-3">
                    <label htmlFor="delete-confirm-input" className="block text-xs font-bold text-slate-600 uppercase tracking-wider">
                      To confirm, please type <span className="font-black text-red-600 select-all bg-red-50 px-1 py-0.5 rounded">DELETE</span> below:
                    </label>
                    <input
                      type="text"
                      id="delete-confirm-input"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3 text-sm focus:outline-none focus:border-red-500 focus:bg-white text-center font-bold tracking-widest placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400"
                      placeholder="Type DELETE to confirm"
                      value={deleteConfirmText}
                      onChange={(e) => setDeleteConfirmText(e.target.value)}
                      autoComplete="off"
                    />
                  </div>

                  <div className="mt-6 flex justify-end gap-3 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={() => {
                        setPaperToDelete(null);
                        setDeleteConfirmText('');
                      }}
                      className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold uppercase tracking-wider rounded-xl cursor-pointer border border-slate-200 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={confirmDeletePaper}
                      disabled={deleteConfirmText !== 'DELETE' || isDeleting}
                      className="px-4 py-2.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-bold uppercase tracking-wider rounded-xl cursor-pointer transition-colors shadow-md shadow-red-100 flex items-center gap-1.5"
                    >
                      {isDeleting ? 'Deleting...' : 'Permanently Delete'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Register Course Modal */}
      {showAddCourseModal && (
        <div className="relative z-50" aria-labelledby="course-modal-title" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm transition-opacity"></div>
          <div className="fixed inset-0 z-50 w-screen overflow-y-auto">
            <div className="flex min-h-full items-end justify-center p-4 text-center sm:items-center sm:p-0">
              <div className="relative transform overflow-hidden rounded-2xl bg-white text-left shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-md border border-slate-200">
                <div className="p-6">
                  <div className="flex items-center gap-3 text-indigo-600 mb-4">
                    <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center shrink-0">
                      <BookOpen className="w-5 h-5 text-indigo-600" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-slate-900" id="course-modal-title">
                        Register New Course
                      </h3>
                      <p className="text-xs text-slate-500 font-medium mt-0.5">Define a formal course code and title.</p>
                    </div>
                  </div>

                  <form onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newCourseCode.trim() || !newCourseTitle.trim()) {
                      setCourseError('Course code and title are required.');
                      return;
                    }
                    setIsRegisteringCourse(true);
                    setCourseError('');
                    setCourseSuccess('');
                    try {
                      const created = await api.createCourse(
                        newCourseCode.trim(),
                        newCourseTitle.trim(),
                        user.id
                      );
                      setCourses(prev => [...prev, created]);
                      setCourseSuccess('Course successfully registered!');
                      setNewCourseCode('');
                      setNewCourseTitle('');
                      setTimeout(() => {
                        setShowAddCourseModal(false);
                        setCourseSuccess('');
                      }, 1200);
                    } catch (err: any) {
                      setCourseError(err.message || 'Failed to register course');
                    } finally {
                      setIsRegisteringCourse(false);
                    }
                  }} className="space-y-4 text-left">
                    <div>
                      <label htmlFor="modal-course-code" className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                        Course Code
                      </label>
                      <input
                        type="text"
                        id="modal-course-code"
                        required
                        placeholder="e.g. MAT201"
                        value={newCourseCode}
                        onChange={(e) => setNewCourseCode(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3 text-sm focus:outline-none focus:border-indigo-500 focus:bg-white text-slate-900"
                      />
                    </div>

                    <div>
                      <label htmlFor="modal-course-title" className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                        Course Title
                      </label>
                      <input
                        type="text"
                        id="modal-course-title"
                        required
                        placeholder="e.g. Advanced Calculus"
                        value={newCourseTitle}
                        onChange={(e) => setNewCourseTitle(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3 text-sm focus:outline-none focus:border-indigo-500 focus:bg-white text-slate-900"
                      />
                    </div>

                    {courseSuccess && (
                      <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-semibold animate-fade-in">
                        {courseSuccess}
                      </div>
                    )}

                    {courseError && (
                      <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 font-semibold animate-fade-in">
                        {courseError}
                      </div>
                    )}

                    <div className="mt-6 flex justify-end gap-3 border-t border-slate-100 pt-4">
                      <button
                        type="button"
                        onClick={() => {
                          setShowAddCourseModal(false);
                          setCourseError('');
                          setCourseSuccess('');
                        }}
                        className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold uppercase tracking-wider rounded-xl cursor-pointer border border-slate-200 transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isRegisteringCourse}
                        className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold uppercase tracking-wider rounded-xl cursor-pointer transition-colors shadow-md shadow-indigo-100"
                      >
                        {isRegisteringCourse ? 'Registering...' : 'Register Course'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Course Modal */}
      {editingCourse && (
        <div className="relative z-50" aria-labelledby="edit-course-modal-title" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm transition-opacity"></div>
          <div className="fixed inset-0 z-50 w-screen overflow-y-auto">
            <div className="flex min-h-full items-end justify-center p-4 text-center sm:items-center sm:p-0">
              <div className="relative transform overflow-hidden rounded-2xl bg-white text-left shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-md border border-slate-200">
                <div className="p-6">
                  <div className="flex items-center gap-3 text-amber-600 mb-4">
                    <div className="w-10 h-10 bg-amber-50 rounded-xl flex items-center justify-center shrink-0">
                      <Pencil className="w-5 h-5 text-amber-600" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-slate-900" id="edit-course-modal-title">Edit Course</h3>
                      <p className="text-xs text-slate-500 font-medium mt-0.5">Update code or title for {editingCourse.code}.</p>
                    </div>
                  </div>

                  <form onSubmit={async (e) => {
                    e.preventDefault();
                    if (!editCode.trim() || !editTitle.trim()) {
                      setCourseError('Course code and title are required.');
                      return;
                    }
                    setIsRegisteringCourse(true);
                    setCourseError('');
                    setCourseSuccess('');
                    try {
                      const updated = await api.updateCourse(
                        editingCourse.id, editCode.trim(), editTitle.trim(), user.id
                      );
                      setCourses(prev => prev.map(c => c.id === updated.id ? updated : c));
                      setCourseSuccess('Course updated successfully!');
                      setTimeout(() => { setEditingCourse(null); setCourseSuccess(''); }, 1200);
                    } catch (err: any) {
                      setCourseError(err.message || 'Failed to update course');
                    } finally {
                      setIsRegisteringCourse(false);
                    }
                  }} className="space-y-4 text-left">
                    <div>
                      <label htmlFor="edit-course-code" className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">Course Code</label>
                      <input type="text" id="edit-course-code" required placeholder="e.g. MAT201"
                        value={editCode} onChange={(e) => setEditCode(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3 text-sm focus:outline-none focus:border-indigo-500 focus:bg-white text-slate-900"
                      />
                    </div>
                    <div>
                      <label htmlFor="edit-course-title" className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">Course Title</label>
                      <input type="text" id="edit-course-title" required placeholder="e.g. Advanced Calculus"
                        value={editTitle} onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3 text-sm focus:outline-none focus:border-indigo-500 focus:bg-white text-slate-900"
                      />
                    </div>
                    {courseSuccess && (
                      <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-semibold">{courseSuccess}</div>
                    )}
                    {courseError && (
                      <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 font-semibold">{courseError}</div>
                    )}
                    <div className="mt-6 flex justify-end gap-3 border-t border-slate-100 pt-4">
                      <button type="button" onClick={() => { setEditingCourse(null); setCourseError(''); setCourseSuccess(''); }}
                        className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold uppercase tracking-wider rounded-xl cursor-pointer border border-slate-200 transition-colors">Cancel</button>
                      <button type="submit" disabled={isRegisteringCourse}
                        className="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-bold uppercase tracking-wider rounded-xl cursor-pointer transition-colors shadow-sm">
                        {isRegisteringCourse ? 'Saving...' : 'Save Changes'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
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
