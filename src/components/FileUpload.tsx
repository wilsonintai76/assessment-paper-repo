import React, { useState, useRef, useEffect } from 'react';
import { Upload, X, FileText, CheckCircle, AlertCircle, Tag as TagIcon, Layers, Hash, PlusCircle } from 'lucide-react';
import { api } from '../lib/api';
import { Paper, User, Course } from '../types';
import { ASSESSMENT_TYPES_LIST } from '../constants/assessments';

interface FileUploadProps {
  user: User;
  onUploadSuccess: (paper: Paper) => void;
  onUploadError?: (error: string) => void;
  paperId?: string; // If updating/uploading a version
  initialAssessmentType?: 'QUIZ' | 'TEST' | 'ASSIGNMENT' | 'CASE STUDY' | 'PRESENTATION';
  initialAssessmentSet?: string;
  initialTags?: string[];
  initialTitle?: string;
  initialCourseCode?: string;
}

export function FileUpload({
  user,
  onUploadSuccess,
  onUploadError,
  paperId,
  initialAssessmentType = 'QUIZ',
  initialAssessmentSet = 'Set A',
  initialTags = [],
  initialTitle = '',
  initialCourseCode = ''
}: FileUploadProps) {
  // Files
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedMarkingSchemeFile, setSelectedMarkingSchemeFile] = useState<File | null>(null);
  
  // Metadata states
  const [title, setTitle] = useState(initialTitle);
  const [courseCode, setCourseCode] = useState(initialCourseCode);
  const [assessmentType, setAssessmentType] = useState(initialAssessmentType);
  const [assessmentSet, setAssessmentSet] = useState(initialAssessmentSet);
  const [tagsInput, setTagsInput] = useState(initialTags.join(', '));

  // Courses states
  const [courses, setCourses] = useState<Course[]>([]);
  const [isAddingCourse, setIsAddingCourse] = useState(false);
  const [newCourseCode, setNewCourseCode] = useState('');
  const [newCourseTitle, setNewCourseTitle] = useState('');
  const [courseError, setCourseError] = useState('');

  useEffect(() => {
    api.getCourses()
      .then(data => {
        setCourses(data);
        if (data.length > 0 && !courseCode) {
          setCourseCode(data[0].code);
        }
      })
      .catch(err => console.error('Failed to fetch courses in FileUpload', err));
  }, []);
  
  // Drag and drop states
  const [isFileDragging, setIsFileDragging] = useState(false);
  const [isMarkingDragging, setIsMarkingDragging] = useState(false);

  // Upload/Progress states
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Refs
  const fileInputRef = useRef<HTMLInputElement>(null);
  const markingSchemeInputRef = useRef<HTMLInputElement>(null);

  // Drag and drop handlers
  const handleDragOver = (e: React.DragEvent, type: 'file' | 'marking') => {
    e.preventDefault();
    if (type === 'file') setIsFileDragging(true);
    else setIsMarkingDragging(true);
  };

  const handleDragLeave = (type: 'file' | 'marking') => {
    if (type === 'file') setIsFileDragging(false);
    else setIsMarkingDragging(false);
  };

  const handleDrop = (e: React.DragEvent, type: 'file' | 'marking') => {
    e.preventDefault();
    if (type === 'file') {
      setIsFileDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file && (file.type === 'application/pdf' || file.name.endsWith('.pdf'))) {
        setSelectedFile(file);
        setErrorMessage(null);
      } else {
        setErrorMessage('Only PDF files are supported for assessment papers.');
      }
    } else {
      setIsMarkingDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file && (file.type === 'application/pdf' || file.name.endsWith('.pdf'))) {
        setSelectedMarkingSchemeFile(file);
        setErrorMessage(null);
      } else {
        setErrorMessage('Only PDF files are supported for marking schemes.');
      }
    }
  };

  // Normal file select handlers
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, type: 'file' | 'marking') => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.type === 'application/pdf' || file.name.endsWith('.pdf')) {
        if (type === 'file') setSelectedFile(file);
        else setSelectedMarkingSchemeFile(file);
        setErrorMessage(null);
      } else {
        setErrorMessage('Please upload a PDF document.');
      }
    }
  };

  // Main submit handler
  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setErrorMessage('Please select a question paper PDF.');
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const parsedTags = tagsInput
        .split(',')
        .map(t => t.trim())
        .filter(t => t);

      const paper = await api.uploadPaper(
        selectedFile,
        user.id,
        parsedTags,
        paperId,
        assessmentType,
        assessmentSet,
        selectedMarkingSchemeFile || undefined,
        setUploadProgress,
        title,
        courseCode
      );

      setSuccessMessage(paperId ? 'New version successfully uploaded!' : 'Assessment paper successfully uploaded!');
      
      // Reset inputs if not updating existing paper
      if (!paperId) {
        setSelectedFile(null);
        setSelectedMarkingSchemeFile(null);
        setTitle('');
        setCourseCode('');
        setAssessmentType('QUIZ');
        setAssessmentSet('Set A');
        setTagsInput('');
      } else {
        setSelectedFile(null);
        setSelectedMarkingSchemeFile(null);
      }

      onUploadSuccess(paper);
    } catch (error: any) {
      const msg = error?.message || 'Failed to upload paper. Please try again.';
      setErrorMessage(msg);
      if (onUploadError) onUploadError(msg);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      {/* Header */}
      <div className="p-6 border-b border-slate-100 bg-slate-50/50">
        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Upload className="w-5 h-5 text-indigo-600 animate-pulse" />
          <span>{paperId ? 'Upload New Paper Version' : 'Upload PDF Assessment Paper'}</span>
        </h3>
        <p className="text-xs text-slate-500 mt-1">
          Provide the assessment PDF file along with structural academic metadata fields for indexing.
        </p>
      </div>

      <form onSubmit={handleUploadSubmit} className="p-6 space-y-6">
        {/* Status Messages */}
        {errorMessage && (
          <div className="p-4 bg-rose-50 border border-rose-100 rounded-xl flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
            <div className="text-xs font-medium text-rose-800">{errorMessage}</div>
          </div>
        )}

        {successMessage && (
          <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-xl flex items-start gap-3 animate-fade-in">
            <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
            <div className="text-xs font-medium text-emerald-800">{successMessage}</div>
          </div>
        )}

        {/* Drag and Drop Zone - Question Paper */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
            Assessment Question Paper (PDF) <span className="text-rose-500">*</span>
          </label>
          <div
            onDragOver={(e) => handleDragOver(e, 'file')}
            onDragLeave={() => handleDragLeave('file')}
            onDrop={(e) => handleDrop(e, 'file')}
            onClick={() => fileInputRef.current?.click()}
            className={`group relative cursor-pointer flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-all min-h-[140px] ${
              selectedFile
                ? 'border-indigo-500 bg-indigo-50/10'
                : isFileDragging
                ? 'border-indigo-600 bg-indigo-50'
                : 'border-slate-300 hover:border-indigo-500 hover:bg-slate-50/50'
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={(e) => handleFileChange(e, 'file')}
              accept="application/pdf"
              className="sr-only"
            />
            
            {selectedFile ? (
              <div className="space-y-2">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-indigo-100 text-indigo-600">
                  <FileText className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-800 truncate max-w-xs mx-auto">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB &bull; PDF Document
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedFile(null);
                  }}
                  className="mt-2 text-xs font-semibold text-rose-500 hover:text-rose-700 inline-flex items-center gap-1 bg-rose-50 hover:bg-rose-100 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" /> Remove
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500 group-hover:bg-indigo-100 group-hover:text-indigo-600 transition-colors">
                  <Upload className="h-6 w-6" />
                </div>
                <div className="text-xs text-slate-600">
                  <span className="font-bold text-indigo-600">Click to upload</span> or drag and drop
                </div>
                <p className="text-[10px] text-slate-400 font-medium">Question Paper PDF up to 50MB</p>
              </div>
            )}
          </div>
        </div>

        {/* Drag and Drop Zone - Marking Scheme */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
            Marking Scheme Document (PDF, Optional)
          </label>
          <div
            onDragOver={(e) => handleDragOver(e, 'marking')}
            onDragLeave={() => handleDragLeave('marking')}
            onDrop={(e) => handleDrop(e, 'marking')}
            onClick={() => markingSchemeInputRef.current?.click()}
            className={`group relative cursor-pointer flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-all min-h-[140px] ${
              selectedMarkingSchemeFile
                ? 'border-indigo-500 bg-indigo-50/10'
                : isMarkingDragging
                ? 'border-indigo-600 bg-indigo-50'
                : 'border-slate-300 hover:border-indigo-500 hover:bg-slate-50/50'
            }`}
          >
            <input
              type="file"
              ref={markingSchemeInputRef}
              onChange={(e) => handleFileChange(e, 'marking')}
              accept="application/pdf"
              className="sr-only"
            />
            
            {selectedMarkingSchemeFile ? (
              <div className="space-y-2">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-indigo-100 text-indigo-600">
                  <FileText className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-800 truncate max-w-xs mx-auto">
                    {selectedMarkingSchemeFile.name}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    {(selectedMarkingSchemeFile.size / (1024 * 1024)).toFixed(2)} MB &bull; PDF Document
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedMarkingSchemeFile(null);
                  }}
                  className="mt-2 text-xs font-semibold text-rose-500 hover:text-rose-700 inline-flex items-center gap-1 bg-rose-50 hover:bg-rose-100 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" /> Remove
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500 group-hover:bg-indigo-100 group-hover:text-indigo-600 transition-colors">
                  <Upload className="h-6 w-6" />
                </div>
                <div className="text-xs text-slate-600">
                  <span className="font-bold text-indigo-600">Click to upload</span> or drag and drop
                </div>
                <p className="text-[10px] text-slate-400 font-medium">Marking Scheme PDF up to 50MB</p>
              </div>
            )}
          </div>
        </div>

        {/* Form Fields: Course Code */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="courseCode" className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1">
              <Hash className="w-3.5 h-3.5 text-slate-400" />
              <span>Course Code</span>
            </label>
            <button
              type="button"
              onClick={() => setIsAddingCourse(!isAddingCourse)}
              className="text-[11px] text-indigo-600 hover:text-indigo-800 font-bold flex items-center gap-1 cursor-pointer bg-transparent border-0 p-0"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              {isAddingCourse ? 'Use Selector' : 'Quick Register'}
            </button>
          </div>

            {isAddingCourse ? (
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5 mt-1.5 text-left">
                <h5 className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">Quick Register Course</h5>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Code (e.g. MAT202)"
                    value={newCourseCode}
                    onChange={(e) => setNewCourseCode(e.target.value)}
                    className="block w-full rounded-lg border border-slate-200 py-1.5 px-2.5 text-slate-900 text-xs bg-white"
                  />
                  <input
                    type="text"
                    placeholder="Title (e.g. Advanced Calculus)"
                    value={newCourseTitle}
                    onChange={(e) => setNewCourseTitle(e.target.value)}
                    className="block w-full rounded-lg border border-slate-200 py-1.5 px-2.5 text-slate-900 text-xs bg-white"
                  />
                </div>

                {courseError && (
                  <p className="text-[10px] font-semibold text-rose-500 bg-rose-50 p-1.5 rounded-md border border-rose-100">
                    {courseError}
                  </p>
                )}
                <div className="flex justify-end gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingCourse(false);
                      setCourseError('');
                    }}
                    className="px-2.5 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-200 rounded-lg cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!newCourseCode.trim() || !newCourseTitle.trim()) {
                        setCourseError('Course code and title are required.');
                        return;
                      }
                      try {
                        const created = await api.createCourse(
                          newCourseCode.trim(),
                          newCourseTitle.trim(),
                          user.id
                        );
                        setCourses(prev => [...prev, created]);
                        setCourseCode(created.code);
                        setNewCourseCode('');
                        setNewCourseTitle('');
                        setCourseError('');
                        setIsAddingCourse(false);
                      } catch (err: any) {
                        setCourseError(err.message || 'Failed to register course');
                      }
                    }}
                    className="px-2.5 py-1 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer"
                  >
                    Register
                  </button>
                </div>
              </div>
            ) : (
              <select
                id="courseCode"
                value={courseCode}
                onChange={(e) => setCourseCode(e.target.value)}
                className="block w-full rounded-xl border border-slate-200 py-2.5 px-3 text-slate-900 shadow-2xs focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-sm bg-white"
              >
                <option value="">-- Select Registered Course --</option>
                {courses.map((course) => (
                  <option key={course.id} value={course.code}>
                    {course.code} &bull; {course.title}
                  </option>
                ))}
              </select>
            )}
        </div>

        {/* Structural Metadata: Assessment Type & Assessment Set */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="assessmentType" className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1">
              <Layers className="w-3.5 h-3.5 text-slate-400" />
              <span>Assessment Type</span>
            </label>
            <select
              id="assessmentType"
              value={assessmentType}
              onChange={(e) => setAssessmentType(e.target.value as any)}
              className="block w-full rounded-xl border border-slate-200 py-2.5 px-3 text-slate-900 shadow-2xs focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-sm bg-white"
            >
              {ASSESSMENT_TYPES_LIST.map((type) => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="assessmentSet" className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1">
              <Layers className="w-3.5 h-3.5 text-slate-400" />
              <span>Assessment Set</span>
            </label>
            <input
              type="text"
              id="assessmentSet"
              value={assessmentSet}
              onChange={(e) => setAssessmentSet(e.target.value)}
              placeholder="e.g. Set A"
              required
              className="block w-full rounded-xl border border-slate-200 py-2.5 px-3 text-slate-900 shadow-2xs focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-sm"
            />
          </div>
        </div>

        {/* Tags */}
        <div className="space-y-1.5">
          <label htmlFor="tags" className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1">
            <TagIcon className="w-3.5 h-3.5 text-slate-400" />
            <span>Tags (comma separated)</span>
          </label>
          <input
            type="text"
            id="tags"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            className="block w-full rounded-xl border border-slate-200 py-2.5 px-3 text-slate-900 shadow-2xs focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-sm"
            placeholder="e.g. math, 2024, calculus, exam"
          />
        </div>

        {/* Real-time Progress Bar */}
        {isUploading && (
          <div className="p-4 bg-indigo-50/50 border border-indigo-100 rounded-xl space-y-2 animate-fade-in text-left">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-indigo-700 animate-pulse flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 animate-ping"></span>
                <span>Uploading documents to server...</span>
              </span>
              <span className="text-xs font-mono font-bold text-indigo-600">{uploadProgress}%</span>
            </div>
            <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
              <div 
                className="bg-indigo-600 h-full rounded-full transition-all duration-300 ease-out shadow-xs"
                style={{ width: `${uploadProgress}%` }}
              ></div>
            </div>
            <p className="text-[10px] text-slate-500 font-medium">
              Please keep this page open. Large files may take a moment to be completely processed and indexed.
            </p>
          </div>
        )}

        {/* Upload Button */}
        <button
          type="submit"
          disabled={isUploading || !selectedFile}
          className="w-full bg-indigo-600 text-white px-6 py-3.5 rounded-xl font-bold shadow-lg shadow-indigo-100 flex items-center justify-center gap-2 hover:bg-indigo-700 hover:shadow-indigo-200 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed text-sm"
        >
          {isUploading ? (
            <>
              <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              <span>Uploading ({uploadProgress}%)</span>
            </>
          ) : (
            <>
              <Upload className="w-4 h-4" />
              <span>{paperId ? 'Upload New Version' : 'Upload Academic Paper'}</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}
