export const ENROLLMENT_CREATED_EVENT = 'enrollment.created';

export interface EnrollmentCreatedEvent {
  enrollmentId: number;
  studentId: number;
  courseId: number;
  createdAt: string;
}
