import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { studentsAPI, lessonsAPI, programsAPI, locationsAPI, coachesAPI, emailNotificationsAPI, certificatesAPI } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Progress } from '../components/ui/progress';
import { PhotoUpload } from '../components/PhotoUpload';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '../components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../components/ui/alert-dialog';
import {
  ArrowLeft,
  Edit,
  Trash2,
  Download,
  CheckCircle,
  Clock,
  Calendar,
  User,
  Phone,
  MapPin,
  Award,
  Loader2,
  Plus,
  Mail,
  ShieldCheck,
  ShieldX,
  FileCheck,
} from 'lucide-react';
import { toast } from 'sonner';

const StudentDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { canEdit, isAdmin } = useAuth();
  const [student, setStudent] = useState(null);
  const [lessons, setLessons] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [locations, setLocations] = useState([]);
  const [coaches, setCoaches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false);
  const [bulkFormData, setBulkFormData] = useState({
    lesson_count: 5,
    start_date: '',
    interval_days: 7,
    coach_id: '',
    location_id: '',
  });
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [formData, setFormData] = useState({});
  const [submitting, setSubmitting] = useState(false);
  
  // Certificate state
  const [certificateStatus, setCertificateStatus] = useState(null);
  const [downloadingCert, setDownloadingCert] = useState(false);
  const [approvingCert, setApprovingCert] = useState(false);

  useEffect(() => {
    loadData();
  }, [id]);

  const loadData = async () => {
    try {
      const [studentRes, lessonsRes, programsRes, locationsRes, coachesRes] = await Promise.all([
        studentsAPI.getById(id),
        lessonsAPI.getAll({ student_id: id }),
        programsAPI.getAll(),
        locationsAPI.getAll({}),
        coachesAPI.getAll({}),
      ]);
      setStudent(studentRes.data);
      setLessons(lessonsRes.data);
      setPrograms(programsRes.data);
      setLocations(locationsRes.data);
      setCoaches(coachesRes.data);
      setFormData(studentRes.data);
      
      // Set default bulk form data
      setBulkFormData(prev => ({
        ...prev,
        coach_id: studentRes.data.coach_id || (coachesRes.data[0]?.id || ''),
        location_id: studentRes.data.location_id,
        start_date: new Date().toISOString().split('T')[0],
      }));
      
      // Check certificate status
      try {
        const certRes = await certificatesAPI.getStatus(id);
        setCertificateStatus(certRes.data);
      } catch (e) {
        setCertificateStatus({ eligible: false });
      }
    } catch (error) {
      toast.error('Failed to load student data');
      navigate('/students');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await studentsAPI.update(id, formData);
      toast.success('Student updated successfully');
      setEditDialogOpen(false);
      loadData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to update student');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    setSubmitting(true);
    try {
      await studentsAPI.delete(id);
      toast.success('Student deleted successfully');
      navigate('/students');
    } catch (error) {
      toast.error('Failed to delete student');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteLesson = async (lessonId) => {
    try {
      await lessonsAPI.completeWithNotification(lessonId);
      toast.success('Lesson marked as complete');
      loadData();
    } catch (error) {
      toast.error('Failed to complete lesson');
    }
  };

  const handleBulkSchedule = async () => {
    if (!bulkFormData.coach_id || !bulkFormData.start_date) {
      toast.error('Please fill in all required fields');
      return;
    }
    
    setSubmitting(true);
    try {
      await lessonsAPI.createBulk({
        student_id: id,
        program_id: student.program_id,
        coach_id: bulkFormData.coach_id,
        location_id: bulkFormData.location_id || student.location_id,
        start_date: bulkFormData.start_date,
        lesson_count: bulkFormData.lesson_count,
        interval_days: bulkFormData.interval_days,
      });
      toast.success(`${bulkFormData.lesson_count} lessons scheduled successfully`);
      setBulkDialogOpen(false);
      loadData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to schedule lessons');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendLessonReminder = async (lessonId) => {
    try {
      await emailNotificationsAPI.sendLessonReminder(lessonId);
      toast.success('Reminder sent successfully');
    } catch (error) {
      toast.error('Failed to send reminder');
    }
  };

  const handlePhotoUpload = (photoUrl) => {
    setStudent(prev => ({ ...prev, photo_url: photoUrl }));
  };

  const handleDownloadCertificate = async () => {
    if (!certificateStatus?.certificate?.approved) {
      toast.error('Certificate must be approved by admin before download');
      return;
    }
    
    setDownloadingCert(true);
    try {
      const response = await certificatesAPI.download(id);
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `certificate_${student.name.replace(/\s+/g, '_')}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success('Certificate downloaded successfully!');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to download certificate');
    } finally {
      setDownloadingCert(false);
    }
  };

  const handleApproveCertificate = async () => {
    if (!certificateStatus?.certificate?.id) return;
    
    setApprovingCert(true);
    try {
      await certificatesAPI.approve(certificateStatus.certificate.id);
      toast.success('Certificate approved! Student can now download it.');
      // Refresh certificate status
      const certRes = await certificatesAPI.getStatus(id);
      setCertificateStatus(certRes.data);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to approve certificate');
    } finally {
      setApprovingCert(false);
    }
  };

  const handleRevokeCertificate = async () => {
    if (!certificateStatus?.certificate?.id) return;
    
    setApprovingCert(true);
    try {
      await certificatesAPI.revoke(certificateStatus.certificate.id);
      toast.success('Certificate approval revoked');
      // Refresh certificate status
      const certRes = await certificatesAPI.getStatus(id);
      setCertificateStatus(certRes.data);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to revoke certificate');
    } finally {
      setApprovingCert(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!student) return null;

  const completedLessons = lessons.filter(l => l.status === 'completed').length;
  const canDownloadCertificate = certificateStatus?.eligible && certificateStatus?.certificate?.approved;
  const isPendingApproval = certificateStatus?.eligible && certificateStatus?.certificate && !certificateStatus?.certificate?.approved;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/students')} data-testid="back-btn">
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-heading font-bold text-slate-900">{student.name}</h1>
          <p className="text-slate-500">{student.program_name}</p>
        </div>
        {canEdit() && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setEditDialogOpen(true)} data-testid="edit-student-btn">
              <Edit className="w-4 h-4 mr-2" />
              Edit
            </Button>
            {isAdmin() && (
              <Button variant="destructive" onClick={() => setDeleteDialogOpen(true)} data-testid="delete-student-btn">
                <Trash2 className="w-4 h-4 mr-2" />
                Delete
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Student Info */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Card */}
        <Card className="lg:col-span-1">
          <CardContent className="p-6">
            <div className="flex flex-col items-center text-center">
              {canEdit() ? (
                <PhotoUpload
                  currentPhotoUrl={student.photo_url}
                  entityType="student"
                  entityId={id}
                  onUploadSuccess={handlePhotoUpload}
                  size="lg"
                  className="mb-4"
                />
              ) : (
                <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-3xl mb-4 overflow-hidden">
                  {student.photo_url ? (
                    <img src={student.photo_url.startsWith('http') ? student.photo_url : `${process.env.REACT_APP_BACKEND_URL}${student.photo_url}`} alt={student.name} className="w-full h-full object-cover" />
                  ) : (
                    student.name.split(' ').map(n => n[0]).join('')
                  )}
                </div>
              )}
              <h2 className="text-xl font-semibold text-slate-900">{student.name}</h2>
              <Badge variant={student.status === 'active' ? 'default' : 'secondary'} className="mt-2">
                {student.status}
              </Badge>
              
              <div className="w-full mt-6 space-y-4">
                <div className="flex items-center gap-3 text-slate-600">
                  <User className="w-4 h-4" />
                  <span>Age: {student.age} years</span>
                </div>
                {student.phone && (
                  <div className="flex items-center gap-3 text-slate-600">
                    <Phone className="w-4 h-4" />
                    <span>{student.phone}</span>
                  </div>
                )}
                <div className="flex items-center gap-3 text-slate-600">
                  <MapPin className="w-4 h-4" />
                  <span>{student.location_name}</span>
                </div>
                <div className="flex items-center gap-3 text-slate-600">
                  <Calendar className="w-4 h-4" />
                  <span>Enrolled: {student.enrollment_date}</span>
                </div>
              </div>

              {student.guardian_name && (
                <div className="w-full mt-6 pt-6 border-t">
                  <h3 className="text-sm font-semibold text-slate-900 mb-2">Guardian</h3>
                  <p className="text-slate-600">{student.guardian_name}</p>
                  {student.guardian_phone && (
                    <p className="text-slate-500 text-sm">{student.guardian_phone}</p>
                  )}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Progress & Lessons */}
        <div className="lg:col-span-2 space-y-6">
          {/* Progress Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Award className="w-5 h-5 text-primary" />
                  Program Progress
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-2xl font-bold text-primary">{Math.round(student.progress_percent)}%</span>
                    <span className="text-slate-500">{completedLessons} of {student.lessons_total} lessons</span>
                  </div>
                  <Progress value={student.progress_percent} className="h-3" />
                </div>
                
                <div className="grid grid-cols-3 gap-4 pt-4 border-t">
                  <div className="text-center">
                    <p className="text-2xl font-bold text-emerald-600">{completedLessons}</p>
                    <p className="text-sm text-slate-500">Completed</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-amber-600">{lessons.filter(l => l.status === 'scheduled').length}</p>
                    <p className="text-sm text-slate-500">Scheduled</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-slate-400">{student.lessons_total - completedLessons}</p>
                    <p className="text-sm text-slate-500">Remaining</p>
                  </div>
                </div>

                {/* Certificate Section */}
                {certificateStatus?.eligible && (
                  <div className="pt-4 border-t space-y-3">
                    <h4 className="font-semibold text-slate-900 flex items-center gap-2">
                      <FileCheck className="w-4 h-4 text-primary" />
                      Certificate Status
                    </h4>
                    
                    {certificateStatus.certificate?.approved ? (
                      <div className="flex items-center justify-between p-3 bg-emerald-50 rounded-lg">
                        <div className="flex items-center gap-2 text-emerald-700">
                          <ShieldCheck className="w-5 h-5" />
                          <div>
                            <p className="font-medium">Approved</p>
                            <p className="text-xs text-emerald-600">
                              by {certificateStatus.certificate.approved_by} on {new Date(certificateStatus.certificate.approved_at).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button 
                            onClick={handleDownloadCertificate} 
                            className="btn-primary" 
                            disabled={downloadingCert}
                            data-testid="download-certificate-btn"
                          >
                            {downloadingCert ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
                            Download PDF
                          </Button>
                          {isAdmin() && (
                            <Button 
                              variant="outline" 
                              onClick={handleRevokeCertificate}
                              disabled={approvingCert}
                              data-testid="revoke-certificate-btn"
                            >
                              {approvingCert ? <Loader2 className="w-4 h-4" /> : <ShieldX className="w-4 h-4" />}
                            </Button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between p-3 bg-amber-50 rounded-lg">
                        <div className="flex items-center gap-2 text-amber-700">
                          <Clock className="w-5 h-5" />
                          <div>
                            <p className="font-medium">Pending Admin Approval</p>
                            <p className="text-xs text-amber-600">Certificate ready, awaiting authorization</p>
                          </div>
                        </div>
                        {isAdmin() ? (
                          <Button 
                            onClick={handleApproveCertificate} 
                            disabled={approvingCert}
                            className="bg-emerald-600 hover:bg-emerald-700"
                            data-testid="approve-certificate-btn"
                          >
                            {approvingCert ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <ShieldCheck className="w-4 h-4 mr-2" />}
                            Approve
                          </Button>
                        ) : (
                          <Button variant="outline" disabled>
                            <Download className="w-4 h-4 mr-2" />
                            Awaiting Approval
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {!certificateStatus?.eligible && student.progress_percent < 100 && (
                  <div className="pt-4 border-t">
                    <p className="text-sm text-slate-500 flex items-center gap-2">
                      <Award className="w-4 h-4" />
                      Complete all lessons to earn your certificate
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Lessons List */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-primary" />
                  Lesson History
                </span>
                {canEdit() && (
                  <Button onClick={() => setBulkDialogOpen(true)} variant="outline" data-testid="bulk-schedule-btn">
                    <Plus className="w-4 h-4 mr-2" />
                    Schedule Lessons
                  </Button>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {lessons.length === 0 ? (
                  <p className="text-center py-8 text-slate-400">No lessons found</p>
                ) : (
                  lessons.map((lesson) => (
                    <div
                      key={lesson.id}
                      className="flex items-center justify-between p-3 rounded-lg bg-slate-50"
                      data-testid={`lesson-item-${lesson.id}`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                          lesson.status === 'completed' ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600'
                        }`}>
                          {lesson.status === 'completed' ? (
                            <CheckCircle className="w-5 h-5" />
                          ) : (
                            <Clock className="w-5 h-5" />
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-slate-900">Lesson #{lesson.lesson_number}</p>
                          <p className="text-sm text-slate-500">
                            {lesson.scheduled_date} • {lesson.coach_name}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={lesson.status === 'completed' ? 'default' : 'secondary'}>
                          {lesson.status}
                        </Badge>
                        {canEdit() && lesson.status === 'scheduled' && (
                          <>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleSendLessonReminder(lesson.id)}
                              title="Send Reminder"
                              data-testid={`send-reminder-${lesson.id}`}
                            >
                              <Mail className="w-4 h-4" />
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => handleCompleteLesson(lesson.id)}
                              data-testid={`complete-lesson-${lesson.id}`}
                            >
                            <CheckCircle className="w-4 h-4 mr-1" />
                            Complete
                          </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Bulk Schedule Dialog */}
      <Dialog open={bulkDialogOpen} onOpenChange={setBulkDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Schedule Multiple Lessons</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Number of Lessons *</Label>
                <Input
                  type="number"
                  value={bulkFormData.lesson_count}
                  onChange={(e) => setBulkFormData({ ...bulkFormData, lesson_count: parseInt(e.target.value) })}
                  min={1}
                  max={52}
                  data-testid="bulk-lesson-count"
                />
              </div>
              <div className="space-y-2">
                <Label>Interval (days) *</Label>
                <Input
                  type="number"
                  value={bulkFormData.interval_days}
                  onChange={(e) => setBulkFormData({ ...bulkFormData, interval_days: parseInt(e.target.value) })}
                  min={1}
                  data-testid="bulk-interval"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Start Date *</Label>
              <Input
                type="date"
                value={bulkFormData.start_date}
                onChange={(e) => setBulkFormData({ ...bulkFormData, start_date: e.target.value })}
                data-testid="bulk-start-date"
              />
            </div>
            <div className="space-y-2">
              <Label>Coach *</Label>
              <Select
                value={bulkFormData.coach_id}
                onValueChange={(value) => setBulkFormData({ ...bulkFormData, coach_id: value })}
              >
                <SelectTrigger data-testid="bulk-coach-select">
                  <SelectValue placeholder="Select coach" />
                </SelectTrigger>
                <SelectContent>
                  {coaches.map((coach) => (
                    <SelectItem key={coach.id} value={coach.id}>{coach.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Location</Label>
              <Select
                value={bulkFormData.location_id}
                onValueChange={(value) => setBulkFormData({ ...bulkFormData, location_id: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Keep current" />
                </SelectTrigger>
                <SelectContent>
                  {locations.map((loc) => (
                    <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="text-sm text-slate-500">
              This will schedule {bulkFormData.lesson_count} lessons, one every {bulkFormData.interval_days} days starting from {bulkFormData.start_date || 'the selected date'}.
            </p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setBulkDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleBulkSchedule} disabled={submitting} data-testid="submit-bulk-schedule">
              {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Schedule {bulkFormData.lesson_count} Lessons
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Student</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdate} className="space-y-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input
                value={formData.name || ''}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Age</Label>
                <Input
                  type="number"
                  value={formData.age || ''}
                  onChange={(e) => setFormData({ ...formData, age: parseInt(e.target.value) })}
                />
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <Select
                  value={formData.status || 'active'}
                  onValueChange={(value) => setFormData({ ...formData, status: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Guardian Name</Label>
              <Input
                value={formData.guardian_name || ''}
                onChange={(e) => setFormData({ ...formData, guardian_name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Guardian Phone</Label>
              <Input
                value={formData.guardian_phone || ''}
                onChange={(e) => setFormData({ ...formData, guardian_phone: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Program</Label>
              <Select
                value={formData.program_id || ''}
                onValueChange={(value) => setFormData({ ...formData, program_id: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {programs.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Location</Label>
              <Select
                value={formData.location_id || ''}
                onValueChange={(value) => setFormData({ ...formData, location_id: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {locations.map((l) => (
                    <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Student</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete {student.name}? This will also delete all their lesson records. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">
              {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default StudentDetail;
