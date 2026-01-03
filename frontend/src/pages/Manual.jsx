import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { 
  BookOpen, 
  Users, 
  GraduationCap, 
  MapPin, 
  Calendar, 
  FileText, 
  Activity, 
  Settings,
  Award,
  Download,
  Shield,
  HelpCircle
} from 'lucide-react';

const ManualSection = ({ icon: Icon, title, children }) => (
  <Card className="mb-6" data-testid={`manual-section-${title.toLowerCase().replace(/\s+/g, '-')}`}>
    <CardHeader>
      <CardTitle className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
          <Icon className="w-5 h-5" />
        </div>
        {title}
      </CardTitle>
    </CardHeader>
    <CardContent className="prose prose-slate max-w-none">
      {children}
    </CardContent>
  </Card>
);

const Manual = () => {
  return (
    <div className="space-y-6 animate-fade-in max-w-4xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-heading font-bold text-slate-900">User Manual</h1>
        <p className="text-slate-500">Complete guide to using the Swim Academy Management System</p>
      </div>

      {/* Quick Start */}
      <Card className="bg-primary/5 border-primary/20">
        <CardContent className="p-6">
          <h2 className="font-heading text-xl font-bold text-primary mb-3">Quick Start Guide</h2>
          <ol className="list-decimal list-inside space-y-2 text-slate-700">
            <li>Log in with your credentials (Admin, Coach, or Viewer)</li>
            <li>First-time users: Click "Load Sample Data" on the login page</li>
            <li>Navigate using the sidebar menu</li>
            <li>Dashboard shows overview statistics - click cards for details</li>
          </ol>
        </CardContent>
      </Card>

      {/* User Roles */}
      <ManualSection icon={Shield} title="User Roles">
        <div className="space-y-4">
          <div>
            <h4 className="font-semibold text-slate-900">Admin</h4>
            <p className="text-slate-600">Full access to all features including:</p>
            <ul className="list-disc list-inside text-slate-600 ml-4">
              <li>Create, edit, and delete students, coaches, programs, and locations</li>
              <li>Access and modify academy settings</li>
              <li>Generate and export reports</li>
              <li>View activity logs and audit trail</li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-slate-900">Coach</h4>
            <p className="text-slate-600">Limited editing access:</p>
            <ul className="list-disc list-inside text-slate-600 ml-4">
              <li>Create and edit students</li>
              <li>Mark lessons as complete</li>
              <li>View all data but cannot delete</li>
              <li>Generate reports</li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-slate-900">Viewer</h4>
            <p className="text-slate-600">Read-only access:</p>
            <ul className="list-disc list-inside text-slate-600 ml-4">
              <li>View all students, coaches, programs, and locations</li>
              <li>View dashboard and statistics</li>
              <li>Cannot make any changes</li>
            </ul>
          </div>
        </div>
      </ManualSection>

      {/* Dashboard */}
      <ManualSection icon={BookOpen} title="Dashboard">
        <p className="text-slate-600">
          The dashboard provides an at-a-glance overview of your academy's key metrics:
        </p>
        <ul className="list-disc list-inside text-slate-600 mt-2">
          <li><strong>Total Students:</strong> Click to see all enrolled students</li>
          <li><strong>Lessons Today:</strong> Shows scheduled lessons for the current day</li>
          <li><strong>Completed Programs:</strong> Students who have finished their program</li>
          <li><strong>Upcoming Lessons:</strong> All future scheduled lessons</li>
        </ul>
        <p className="text-slate-600 mt-4">
          The bottom section shows today's lesson schedule and student progress bars.
        </p>
      </ManualSection>

      {/* Students */}
      <ManualSection icon={Users} title="Students">
        <p className="text-slate-600">
          Manage all student enrollment and progress:
        </p>
        <ul className="list-disc list-inside text-slate-600 mt-2">
          <li><strong>Add Student:</strong> Click "Add Student" button and fill in details</li>
          <li><strong>View Details:</strong> Click on any student row to see full profile</li>
          <li><strong>Edit Student:</strong> In detail view, click Edit button</li>
          <li><strong>Track Progress:</strong> Progress bar shows lessons completed</li>
          <li><strong>Mark Lessons Complete:</strong> In detail view, click Complete on lessons</li>
          <li><strong>Download Certificate:</strong> Available when student completes 100%</li>
        </ul>
        <p className="text-slate-600 mt-4">
          Use filters to search by name, status, or program.
        </p>
      </ManualSection>

      {/* Coaches */}
      <ManualSection icon={GraduationCap} title="Coaches">
        <p className="text-slate-600">
          Manage your coaching staff (Admin only for create/edit/delete):
        </p>
        <ul className="list-disc list-inside text-slate-600 mt-2">
          <li>Add coaches with their specialization and contact info</li>
          <li>Assign coaches to programs and locations</li>
          <li>Set coach status as active or inactive</li>
        </ul>
      </ManualSection>

      {/* Programs */}
      <ManualSection icon={BookOpen} title="Programs">
        <p className="text-slate-600">
          Create and manage swim training programs:
        </p>
        <ul className="list-disc list-inside text-slate-600 mt-2">
          <li><strong>Click to expand:</strong> See assigned coaches and enrolled students</li>
          <li><strong>Set lesson count:</strong> Determines total lessons for completion</li>
          <li><strong>Certificate:</strong> Enable/disable certificates for each program</li>
          <li><strong>Levels:</strong> Beginner, Intermediate, or Advanced</li>
        </ul>
      </ManualSection>

      {/* Locations */}
      <ManualSection icon={MapPin} title="Locations">
        <p className="text-slate-600">
          Manage pool locations and facilities:
        </p>
        <ul className="list-disc list-inside text-slate-600 mt-2">
          <li><strong>Click to expand:</strong> See responsible coaches and students at location</li>
          <li><strong>Capacity:</strong> Maximum students the location can accommodate</li>
          <li><strong>Status:</strong> Active or inactive locations</li>
        </ul>
      </ManualSection>

      {/* Lessons */}
      <ManualSection icon={Calendar} title="Lessons">
        <p className="text-slate-600">
          Schedule and track lesson progress:
        </p>
        <ul className="list-disc list-inside text-slate-600 mt-2">
          <li><strong>Schedule Lesson:</strong> Select student, coach, date, and location</li>
          <li><strong>Filter:</strong> By date, status, or coach</li>
          <li><strong>Complete Lesson:</strong> Click Complete button to mark done</li>
          <li><strong>Auto-created:</strong> Lessons are auto-created when adding students</li>
        </ul>
      </ManualSection>

      {/* Reports */}
      <ManualSection icon={FileText} title="Reports">
        <p className="text-slate-600">
          Export data in various formats:
        </p>
        <ul className="list-disc list-inside text-slate-600 mt-2">
          <li><strong>Students CSV:</strong> Spreadsheet-compatible student list</li>
          <li><strong>Students PDF:</strong> Formatted report for printing</li>
          <li><strong>Lessons CSV:</strong> Complete lesson history</li>
        </ul>
      </ManualSection>

      {/* Certificates */}
      <ManualSection icon={Award} title="Certificates">
        <p className="text-slate-600">
          Generate completion certificates:
        </p>
        <ul className="list-disc list-inside text-slate-600 mt-2">
          <li>Available when a student completes 100% of their program lessons</li>
          <li>Click "Certificate" button on student detail page</li>
          <li>Downloads as PDF with student name, program, and completion date</li>
          <li>Certificates can be enabled/disabled per program</li>
        </ul>
      </ManualSection>

      {/* Activity Feed */}
      <ManualSection icon={Activity} title="Activity Feed">
        <p className="text-slate-600">
          Track all system activities for accountability:
        </p>
        <ul className="list-disc list-inside text-slate-600 mt-2">
          <li>See who created, updated, or deleted records</li>
          <li>Filter by activity type (students, lessons, etc.)</li>
          <li>Click to expand and see full details</li>
          <li>Includes timestamp and user information</li>
        </ul>
      </ManualSection>

      {/* Settings */}
      <ManualSection icon={Settings} title="Settings (Admin Only)">
        <p className="text-slate-600">
          Customize academy branding and information:
        </p>
        <ul className="list-disc list-inside text-slate-600 mt-2">
          <li><strong>Logo:</strong> Add your academy logo URL</li>
          <li><strong>Academy Name:</strong> Displayed throughout the app</li>
          <li><strong>About Text:</strong> Shown on the About page</li>
          <li><strong>Gallery:</strong> Add image URLs for the gallery</li>
          <li><strong>Contact Info:</strong> Email, phone, and address</li>
        </ul>
      </ManualSection>

      {/* Tips */}
      <Card className="bg-secondary/5 border-secondary/20">
        <CardContent className="p-6">
          <h2 className="font-heading text-xl font-bold text-secondary mb-3 flex items-center gap-2">
            <HelpCircle className="w-5 h-5" />
            Pro Tips
          </h2>
          <ul className="list-disc list-inside space-y-2 text-slate-700">
            <li>Use keyboard shortcut <code className="bg-slate-200 px-1 rounded">Ctrl/Cmd + K</code> for quick search</li>
            <li>Click dashboard cards to quickly navigate to filtered views</li>
            <li>Export reports regularly for backup purposes</li>
            <li>Keep coach and location information up to date for accurate scheduling</li>
            <li>Check the Activity Feed to audit important changes</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
};

export default Manual;
