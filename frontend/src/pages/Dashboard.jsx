import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { dashboardAPI, lessonsAPI, studentsAPI, notificationsAPI } from '../lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Progress } from '../components/ui/progress';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import {
  Users,
  GraduationCap,
  MapPin,
  Calendar,
  Award,
  TrendingUp,
  Clock,
  CheckCircle,
  Loader2,
  Bell,
  BellRing,
  AlertCircle,
  Info,
  CheckCircle2,
  XCircle,
  RefreshCw,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import { toast } from 'sonner';

const StatCard = ({ title, value, icon: Icon, color, onClick, subtitle }) => (
  <Card 
    className="stats-card group cursor-pointer" 
    onClick={onClick}
    data-testid={`stat-${title.toLowerCase().replace(/\s+/g, '-')}`}
  >
    <CardContent className="p-6">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="text-3xl font-bold text-slate-900 mt-1">{value}</p>
          {subtitle && <p className="text-xs text-slate-400 mt-1">{subtitle}</p>}
        </div>
        <div className={`p-3 rounded-xl ${color} transition-transform group-hover:scale-110`}>
          <Icon className="w-6 h-6 text-white" />
        </div>
      </div>
    </CardContent>
  </Card>
);

// Notification type icons and colors
const notificationConfig = {
  info: { icon: Info, color: 'text-blue-500', bg: 'bg-blue-50' },
  success: { icon: CheckCircle2, color: 'text-green-500', bg: 'bg-green-50' },
  warning: { icon: AlertCircle, color: 'text-amber-500', bg: 'bg-amber-50' },
  error: { icon: XCircle, color: 'text-red-500', bg: 'bg-red-50' },
};

const NotificationItem = ({ notification, onMarkRead }) => {
  const config = notificationConfig[notification.type] || notificationConfig.info;
  const IconComponent = config.icon;
  
  return (
    <div 
      className={`p-3 rounded-lg ${notification.read ? 'bg-slate-50' : config.bg} transition-colors cursor-pointer hover:opacity-80`}
      onClick={() => !notification.read && onMarkRead(notification.id)}
      data-testid={`notification-${notification.id}`}
    >
      <div className="flex items-start gap-3">
        <IconComponent className={`w-5 h-5 mt-0.5 ${config.color}`} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <p className={`font-medium text-sm ${notification.read ? 'text-slate-600' : 'text-slate-900'}`}>
              {notification.title}
            </p>
            {!notification.read && (
              <span className="w-2 h-2 rounded-full bg-primary flex-shrink-0" />
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{notification.message}</p>
          <p className="text-xs text-slate-400 mt-1">
            {new Date(notification.created_at).toLocaleString()}
          </p>
        </div>
      </div>
    </div>
  );
};

const Dashboard = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [todayLessons, setTodayLessons] = useState([]);
  const [recentStudents, setRecentStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogData, setDialogData] = useState({ title: '', items: [] });
  
  // Real-time notifications state
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadNotifications = useCallback(async () => {
    try {
      const response = await notificationsAPI.getAll({});
      setNotifications(response.data.slice(0, 10)); // Show last 10
      setUnreadCount(response.data.filter(n => !n.read).length);
    } catch (error) {
      console.error('Failed to load notifications');
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
    loadNotifications();
    
    // Auto-refresh notifications every 30 seconds for real-time updates
    const interval = setInterval(() => {
      loadNotifications();
    }, 30000);
    
    return () => clearInterval(interval);
  }, [loadNotifications]);

  const loadDashboardData = async () => {
    try {
      const [statsRes, lessonsRes, studentsRes] = await Promise.all([
        dashboardAPI.getStats(),
        lessonsAPI.getAll({ date: new Date().toISOString().split('T')[0] }),
        studentsAPI.getAll({ status: 'active' }),
      ]);
      
      setStats(statsRes.data);
      setTodayLessons(lessonsRes.data.slice(0, 5));
      setRecentStudents(studentsRes.data.slice(0, 5));
    } catch (error) {
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadDashboardData(), loadNotifications()]);
    setRefreshing(false);
    toast.success('Dashboard refreshed');
  };

  const handleMarkNotificationRead = async (id) => {
    try {
      await notificationsAPI.markRead(id);
      setNotifications(prev => 
        prev.map(n => n.id === id ? { ...n, read: true } : n)
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      toast.error('Failed to mark notification as read');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationsAPI.markAllRead();
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      setUnreadCount(0);
      toast.success('All notifications marked as read');
    } catch (error) {
      toast.error('Failed to mark all as read');
    }
  };

  const handleStatClick = async (type) => {
    try {
      let items = [];
      let title = '';
      
      switch (type) {
        case 'students':
          const studentsRes = await studentsAPI.getAll({});
          items = studentsRes.data.map(s => ({
            name: s.name,
            subtitle: `${s.program_name || 'No program'} - ${s.status}`,
            onClick: () => navigate(`/students/${s.id}`)
          }));
          title = 'All Students';
          break;
        case 'lessons-today':
          const lessonsRes = await lessonsAPI.getAll({ date: new Date().toISOString().split('T')[0] });
          items = lessonsRes.data.map(l => ({
            name: `${l.student_name} - Lesson #${l.lesson_number}`,
            subtitle: `${l.coach_name || 'No coach'} - ${l.status}`,
            onClick: () => navigate('/lessons')
          }));
          title = "Today's Lessons";
          break;
        case 'completed':
          const completedRes = await studentsAPI.getAll({});
          items = completedRes.data.filter(s => s.progress_percent >= 100).map(s => ({
            name: s.name,
            subtitle: `${s.program_name || 'Program'} - Completed`,
            onClick: () => navigate(`/students/${s.id}`)
          }));
          title = 'Completed Programs';
          break;
        default:
          return;
      }
      
      setDialogData({ title, items });
      setDialogOpen(true);
    } catch (error) {
      toast.error('Failed to load data');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header with Refresh */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-slate-900">Dashboard</h1>
          <p className="text-slate-500">Welcome back! Here&apos;s your academy overview.</p>
        </div>
        <Button 
          variant="outline" 
          onClick={handleRefresh} 
          disabled={refreshing}
          data-testid="refresh-dashboard-btn"
        >
          <RefreshCw className={`w-4 h-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Real-time Alerts Panel */}
      <Card className="border-l-4 border-l-primary" data-testid="alerts-panel">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-heading flex items-center gap-2">
              {unreadCount > 0 ? (
                <BellRing className="w-5 h-5 text-primary animate-pulse" />
              ) : (
                <Bell className="w-5 h-5 text-primary" />
              )}
              Real-time Alerts
              {unreadCount > 0 && (
                <Badge variant="destructive" className="ml-2" data-testid="unread-count">
                  {unreadCount} new
                </Badge>
              )}
            </CardTitle>
            {unreadCount > 0 && (
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={handleMarkAllRead}
                data-testid="mark-all-read-btn"
              >
                Mark all read
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {notifications.length === 0 ? (
            <div className="text-center py-6 text-slate-400">
              <Bell className="w-10 h-10 mx-auto mb-2 opacity-50" />
              <p>No notifications yet</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {notifications.map((notification) => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  onMarkRead={handleMarkNotificationRead}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Total Students"
          value={stats?.total_students || 0}
          subtitle={`${stats?.active_students || 0} active`}
          icon={Users}
          color="bg-primary"
          onClick={() => handleStatClick('students')}
        />
        <StatCard
          title="Lessons Today"
          value={stats?.lessons_today || 0}
          subtitle="Scheduled sessions"
          icon={Calendar}
          color="bg-secondary"
          onClick={() => handleStatClick('lessons-today')}
        />
        <StatCard
          title="Completed Programs"
          value={stats?.completed_programs || 0}
          subtitle="Students graduated"
          icon={Award}
          color="bg-accent"
          onClick={() => handleStatClick('completed')}
        />
        <StatCard
          title="Upcoming Lessons"
          value={stats?.upcoming_lessons || 0}
          subtitle="Scheduled ahead"
          icon={Clock}
          color="bg-emerald-500"
          onClick={() => navigate('/lessons')}
        />
      </div>

      {/* Second row stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard
          title="Total Coaches"
          value={stats?.total_coaches || 0}
          icon={GraduationCap}
          color="bg-violet-500"
          onClick={() => navigate('/coaches')}
        />
        <StatCard
          title="Programs"
          value={stats?.total_programs || 0}
          icon={TrendingUp}
          color="bg-pink-500"
          onClick={() => navigate('/programs')}
        />
        <StatCard
          title="Locations"
          value={stats?.total_locations || 0}
          icon={MapPin}
          color="bg-amber-500"
          onClick={() => navigate('/locations')}
        />
      </div>

      {/* Content grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's Lessons */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg font-heading flex items-center gap-2">
              <Calendar className="w-5 h-5 text-primary" />
              Today&apos;s Lessons
            </CardTitle>
          </CardHeader>
          <CardContent>
            {todayLessons.length === 0 ? (
              <div className="text-center py-8 text-slate-400">
                <Calendar className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No lessons scheduled for today</p>
              </div>
            ) : (
              <div className="space-y-3">
                {todayLessons.map((lesson) => (
                  <div
                    key={lesson.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-slate-50 hover:bg-slate-100 cursor-pointer transition-colors"
                    onClick={() => navigate('/lessons')}
                    data-testid={`lesson-${lesson.id}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm">
                        #{lesson.lesson_number}
                      </div>
                      <div>
                        <p className="font-medium text-slate-900">{lesson.student_name}</p>
                        <p className="text-sm text-slate-500">{lesson.coach_name}</p>
                      </div>
                    </div>
                    <Badge variant={lesson.status === 'completed' ? 'default' : 'secondary'}>
                      {lesson.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Students */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg font-heading flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              Student Progress
            </CardTitle>
          </CardHeader>
          <CardContent>
            {recentStudents.length === 0 ? (
              <div className="text-center py-8 text-slate-400">
                <Users className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No students found</p>
              </div>
            ) : (
              <div className="space-y-4">
                {recentStudents.map((student) => (
                  <div
                    key={student.id}
                    className="cursor-pointer hover:bg-slate-50 p-3 rounded-lg transition-colors"
                    onClick={() => navigate(`/students/${student.id}`)}
                    data-testid={`student-progress-${student.id}`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-xs">
                          {student.name.split(' ').map(n => n[0]).join('')}
                        </div>
                        <div>
                          <p className="font-medium text-slate-900 text-sm">{student.name}</p>
                          <p className="text-xs text-slate-500">{student.program_name}</p>
                        </div>
                      </div>
                      <span className="text-sm font-semibold text-primary">
                        {Math.round(student.progress_percent)}%
                      </span>
                    </div>
                    <Progress value={student.progress_percent} className="h-2" />
                    <div className="flex justify-between mt-1">
                      <span className="text-xs text-slate-400">
                        {student.lessons_completed}/{student.lessons_total} lessons
                      </span>
                      {student.progress_percent >= 100 && (
                        <span className="text-xs text-emerald-600 flex items-center gap-1">
                          <CheckCircle className="w-3 h-3" /> Completed
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Detail Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{dialogData.title}</DialogTitle>
          </DialogHeader>
          <div className="max-h-96 overflow-y-auto space-y-2">
            {dialogData.items.length === 0 ? (
              <p className="text-center py-8 text-slate-400">No items found</p>
            ) : (
              dialogData.items.map((item, i) => (
                <div
                  key={i}
                  className="p-3 rounded-lg bg-slate-50 hover:bg-slate-100 cursor-pointer transition-colors"
                  onClick={() => {
                    setDialogOpen(false);
                    item.onClick();
                  }}
                >
                  <p className="font-medium text-slate-900">{item.name}</p>
                  <p className="text-sm text-slate-500">{item.subtitle}</p>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Dashboard;
