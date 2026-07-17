import { Paper } from '../types';

/**
 * Constants for defined assessment types.
 */
export const ASSESSMENT_TYPES = {
  QUIZ: 'QUIZ',
  TEST: 'TEST',
  ASSIGNMENT: 'ASSIGNMENT',
  CASE_STUDY: 'CASE STUDY',
  PRESENTATION: 'PRESENTATION'
} as const;

/**
 * Returns the correct plural form for each assessment type.
 */
export function getAssessmentPlural(type: string): string {
  switch (type) {
    case 'QUIZ': return 'QUIZZES';
    case 'TEST': return 'TESTS';
    case 'ASSIGNMENT': return 'ASSIGNMENTS';
    case 'CASE STUDY': return 'CASE STUDIES';
    case 'PRESENTATION': return 'PRESENTATIONS';
    default: return type + 'S';
  }
}

/**
 * Union type representing valid assessment types.
 */
export type AssessmentType = typeof ASSESSMENT_TYPES[keyof typeof ASSESSMENT_TYPES];

/**
 * Ordered list of all valid assessment types.
 */
export const ASSESSMENT_TYPES_LIST: AssessmentType[] = [
  ASSESSMENT_TYPES.QUIZ,
  ASSESSMENT_TYPES.TEST,
  ASSESSMENT_TYPES.ASSIGNMENT,
  ASSESSMENT_TYPES.CASE_STUDY,
  ASSESSMENT_TYPES.PRESENTATION
];

/**
 * Structured container mapping each assessment type to its list of papers.
 */
export interface CategorizedAssessments {
  QUIZ: Paper[];
  TEST: Paper[];
  ASSIGNMENT: Paper[];
  'CASE STUDY': Paper[];
  PRESENTATION: Paper[];
}

/**
 * Categorizes an array of papers/assessments into a structured object grouped by assessment type.
 * Ensures every assessment type is initialized as an empty array even if there are no papers for that type.
 * 
 * @param papers Flat list of paper assessments
 * @returns CategorizedAssessments object
 */
export function categorizeAssessments(papers: Paper[]): CategorizedAssessments {
  const categorized: CategorizedAssessments = {
    QUIZ: [],
    TEST: [],
    ASSIGNMENT: [],
    'CASE STUDY': [],
    PRESENTATION: []
  };

  papers.forEach((paper) => {
    const rawType = paper.assessmentType || 'QUIZ';
    // Normalize to uppercase with handling for 'CASE STUDY'
    const typeUpper = rawType.toUpperCase().trim();
    
    if (typeUpper === 'QUIZ') {
      categorized.QUIZ.push(paper);
    } else if (typeUpper === 'TEST') {
      categorized.TEST.push(paper);
    } else if (typeUpper === 'ASSIGNMENT') {
      categorized.ASSIGNMENT.push(paper);
    } else if (typeUpper === 'CASE STUDY' || typeUpper === 'CASE_STUDY') {
      categorized['CASE STUDY'].push(paper);
    } else if (typeUpper === 'PRESENTATION') {
      categorized.PRESENTATION.push(paper);
    } else {
      // Default fallback for any unexpected type values
      categorized.QUIZ.push(paper);
    }
  });

  return categorized;
}
