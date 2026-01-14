import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { landingAPI, uploadAPI } from '../lib/api';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';
import { Label } from '../components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '../components/ui/dialog';
import {
  Waves,
  ChevronRight,
  Phone,
  Mail,
  MapPin,
  Shield,
  Award,
  Users,
  Clock,
  CheckCircle,
  Play,
  Download,
  ExternalLink,
  Star,
  Calendar,
  GraduationCap,
  Heart,
  MessageCircle,
  Facebook,
  Instagram,
  Menu,
  X,
  ArrowRight,
  Sparkles,
  TrendingUp,
  FileText,
  Lock,
  Eye,
  UserCheck,
  BookOpen,
  Edit2,
  Loader2,
  Upload,
  Trash2,
  Plus,
  Image,
  Video,
  Save,
} from 'lucide-react';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

// Hero Images
const defaultHeroImages = [
  'https://images.pexels.com/photos/6011942/pexels-photo-6011942.jpeg',
  'https://images.pexels.com/photos/6011945/pexels-photo-6011945.jpeg',
  'https://images.pexels.com/photos/9044082/pexels-photo-9044082.jpeg',
];

// Icon mapping for features
const iconMap = {
  Shield, Award, TrendingUp, FileText, Users, Heart, Clock, Calendar, 
  GraduationCap, Lock, Eye, UserCheck, BookOpen, CheckCircle, Star, MapPin
};

// Role Access Data
const roleAccessData = [
  { role: 'Admin/Owner', level: 100, icon: Lock, description: 'Full system access, user management, settings, certificates approval', color: 'bg-red-500' },
  { role: 'Manager', level: 80, icon: UserCheck, description: 'Manage students, programs, coaches, view all data', color: 'bg-orange-500' },
  { role: 'Coach', level: 50, icon: GraduationCap, description: 'View assigned students, mark attendance, add progress notes', color: 'bg-blue-500' },
  { role: 'Viewer', level: 30, icon: Eye, description: 'Read-only analytics, aggregate statistics, no personal data', color: 'bg-purple-500' },
  { role: 'Parent', level: 20, icon: Heart, description: 'View own children\'s progress, lessons, and certificates', color: 'bg-pink-500' },
  { role: 'Student', level: 10, icon: BookOpen, description: 'View own progress and upcoming lessons', color: 'bg-teal-500' },
];

const LandingPage = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated, isAdmin } = useAuth();
  
  const [currentHeroImage, setCurrentHeroImage] = useState(0);
  const [currentTestimonial, setCurrentTestimonial] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [locationFilter, setLocationFilter] = useState('all');
  
  // Admin edit mode
  const [editMode, setEditMode] = useState(false);
  const [saving, setSaving] = useState(false);
  
  // Landing config from API
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  
  // Edit dialogs
  const [editingProgram, setEditingProgram] = useState(null);
  const [editingLocation, setEditingLocation] = useState(null);
  const [editingTestimonial, setEditingTestimonial] = useState(null);
  const [editingFeature, setEditingFeature] = useState(null);
  const [editingContact, setEditingContact] = useState(false);
  const [editingHero, setEditingHero] = useState(false);
  const [addingTestimonial, setAddingTestimonial] = useState(false);
  
  // Contact form
  const [contactForm, setContactForm] = useState({ name: '', email: '', message: '' });
  
  // Refs for smooth scrolling
  const heroRef = useRef(null);
  const programsRef = useRef(null);
  const featuresRef = useRef(null);
  const appRef = useRef(null);
  const testimonialsRef = useRef(null);
  const locationsRef = useRef(null);
  const contactRef = useRef(null);

  // Load landing config
  useEffect(() => {
    loadConfig();
  }, []);

  // Auto-rotate hero images
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentHeroImage((prev) => (prev + 1) % defaultHeroImages.length);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  // Auto-rotate testimonials
  useEffect(() => {
    if (config?.testimonials?.length > 0) {
      const interval = setInterval(() => {
        setCurrentTestimonial((prev) => (prev + 1) % config.testimonials.length);
      }, 6000);
      return () => clearInterval(interval);
    }
  }, [config?.testimonials?.length]);

  const loadConfig = async () => {
    try {
      const res = await landingAPI.getConfig();
      setConfig(res.data);
    } catch (error) {
      console.error('Error loading config:', error);
    } finally {
      setLoading(false);
    }
  };

  const scrollToSection = (ref) => {
    ref.current?.scrollIntoView({ behavior: 'smooth' });
    setMobileMenuOpen(false);
  };

  const openWhatsApp = (customMessage) => {
    const message = customMessage || "Hi! I'm interested in swimming lessons at Eswatini Seals Swim Academy.";
    const phone = config?.contact?.whatsapp?.replace(/\s/g, '') || '26876817515';
    window.open(`https://wa.me/${phone.startsWith('+') ? phone.substring(1) : phone.startsWith('268') ? phone : '268' + phone}?text=${encodeURIComponent(message)}`, '_blank');
  };

  // Production app URL for enrollment deep-links
  const LIVE_APP_URL = process.env.REACT_APP_LIVE_APP_URL || '';
  
  const handleEnroll = (programId, locationId = null) => {
    const enrollPath = `/enroll/${programId}${locationId ? `?location=${locationId}` : ''}`;
    const loginPath = `/login?redirect=${encodeURIComponent(enrollPath)}`;
    
    if (LIVE_APP_URL) {
      // Standalone landing page - link to live app
      window.open(`${LIVE_APP_URL}${loginPath}`, '_blank');
    } else if (isAuthenticated) {
      // Integrated mode - go directly to enrollment
      navigate(enrollPath);
    } else {
      // Integrated mode - redirect to login
      navigate(loginPath);
    }
  };

  // Admin save functions
  const saveProgram = async (programData) => {
    setSaving(true);
    try {
      await landingAPI.updateProgram(programData.id, programData);
      await loadConfig();
      setEditingProgram(null);
      toast.success('Program updated successfully');
    } catch (error) {
      toast.error('Failed to update program');
    } finally {
      setSaving(false);
    }
  };

  const saveLocation = async (locationData) => {
    setSaving(true);
    try {
      await landingAPI.updateLocation(locationData.id, locationData);
      await loadConfig();
      setEditingLocation(null);
      toast.success('Location updated successfully');
    } catch (error) {
      toast.error('Failed to update location');
    } finally {
      setSaving(false);
    }
  };

  const saveTestimonial = async (testimonialData) => {
    setSaving(true);
    try {
      if (addingTestimonial) {
        await landingAPI.addTestimonial(testimonialData);
        setAddingTestimonial(false);
      } else {
        await landingAPI.updateTestimonial(testimonialData.id, testimonialData);
      }
      await loadConfig();
      setEditingTestimonial(null);
      toast.success('Testimonial saved successfully');
    } catch (error) {
      toast.error('Failed to save testimonial');
    } finally {
      setSaving(false);
    }
  };

  const deleteTestimonial = async (id) => {
    if (!window.confirm('Delete this testimonial?')) return;
    try {
      await landingAPI.deleteTestimonial(id);
      await loadConfig();
      toast.success('Testimonial deleted');
    } catch (error) {
      toast.error('Failed to delete testimonial');
    }
  };

  const saveFeature = async (featureData) => {
    setSaving(true);
    try {
      await landingAPI.updateFeature(featureData.id, featureData);
      await loadConfig();
      setEditingFeature(null);
      toast.success('Feature updated successfully');
    } catch (error) {
      toast.error('Failed to update feature');
    } finally {
      setSaving(false);
    }
  };

  const saveContact = async (contactData) => {
    setSaving(true);
    try {
      await landingAPI.updateConfig({ contact: contactData });
      await loadConfig();
      setEditingContact(false);
      toast.success('Contact info updated successfully');
    } catch (error) {
      toast.error('Failed to update contact info');
    } finally {
      setSaving(false);
    }
  };

  const saveHero = async (heroData) => {
    setSaving(true);
    try {
      await landingAPI.updateConfig({ hero: heroData, logo_url: heroData.logo_url });
      await loadConfig();
      setEditingHero(false);
      toast.success('Hero section updated successfully');
    } catch (error) {
      toast.error('Failed to update hero section');
    } finally {
      setSaving(false);
    }
  };

  const filteredPrograms = config?.programs?.filter(program => {
    if (locationFilter === 'all') return true;
    return program.locations?.includes(locationFilter);
  }) || [];

  const isAdminUser = isAuthenticated && isAdmin && isAdmin();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Admin Edit Mode Toggle */}
      {isAdminUser && (
        <div className="fixed bottom-6 right-6 z-50">
          <Button
            onClick={() => setEditMode(!editMode)}
            className={`shadow-lg ${editMode ? 'bg-green-500 hover:bg-green-600' : 'bg-primary hover:bg-primary-600'}`}
          >
            {editMode ? <><CheckCircle className="w-4 h-4 mr-2" /> Exit Edit Mode</> : <><Edit2 className="w-4 h-4 mr-2" /> Edit Page</>}
          </Button>
        </div>
      )}

      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-md shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <div className="flex items-center gap-3 cursor-pointer" onClick={() => scrollToSection(heroRef)}>
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-primary-600 flex items-center justify-center">
                {config?.logo_url ? (
                  <img src={config.logo_url} alt="Logo" className="w-8 h-8 object-contain" />
                ) : (
                  <Waves className="w-6 h-6 text-white" />
                )}
              </div>
              <div className="hidden sm:block">
                <h1 className="font-heading font-bold text-primary text-lg leading-tight">{config?.hero?.academy_name || 'Eswatini Seals'}</h1>
                <p className="text-xs text-slate-500">{config?.hero?.academy_subtitle || 'Swim Academy'}</p>
              </div>
            </div>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center gap-6">
              <button onClick={() => scrollToSection(programsRef)} className="text-slate-600 hover:text-primary transition-colors font-medium">Programs</button>
              <button onClick={() => scrollToSection(featuresRef)} className="text-slate-600 hover:text-primary transition-colors font-medium">Features</button>
              <button onClick={() => scrollToSection(locationsRef)} className="text-slate-600 hover:text-primary transition-colors font-medium">Locations</button>
              <button onClick={() => scrollToSection(testimonialsRef)} className="text-slate-600 hover:text-primary transition-colors font-medium">Testimonials</button>
              <button onClick={() => scrollToSection(contactRef)} className="text-slate-600 hover:text-primary transition-colors font-medium">Contact</button>
            </div>

            {/* CTA Buttons */}
            <div className="hidden md:flex items-center gap-3">
              {isAuthenticated && !LIVE_APP_URL ? (
                <Button onClick={() => navigate('/dashboard')} className="bg-primary hover:bg-primary-600">
                  Dashboard
                </Button>
              ) : (
                <>
                  <Button 
                    variant="outline" 
                    onClick={() => LIVE_APP_URL ? window.open(`${LIVE_APP_URL}/login`, '_blank') : navigate('/login')} 
                    className="border-primary text-primary hover:bg-primary hover:text-white"
                  >
                    Sign In
                  </Button>
                  <Button onClick={() => openWhatsApp()} className="bg-green-500 hover:bg-green-600 text-white">
                    <MessageCircle className="w-4 h-4 mr-2" />
                    WhatsApp
                  </Button>
                </>
              )}
            </div>

            {/* Mobile Menu Button */}
            <button className="md:hidden p-2" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-t shadow-lg">
            <div className="px-4 py-4 space-y-3">
              <button onClick={() => scrollToSection(programsRef)} className="block w-full text-left py-2 text-slate-600 hover:text-primary">Programs</button>
              <button onClick={() => scrollToSection(featuresRef)} className="block w-full text-left py-2 text-slate-600 hover:text-primary">Features</button>
              <button onClick={() => scrollToSection(locationsRef)} className="block w-full text-left py-2 text-slate-600 hover:text-primary">Locations</button>
              <button onClick={() => scrollToSection(testimonialsRef)} className="block w-full text-left py-2 text-slate-600 hover:text-primary">Testimonials</button>
              <button onClick={() => scrollToSection(contactRef)} className="block w-full text-left py-2 text-slate-600 hover:text-primary">Contact</button>
              <div className="pt-3 border-t flex gap-3">
                {isAuthenticated ? (
                  <Button onClick={() => navigate('/dashboard')} className="flex-1">Dashboard</Button>
                ) : (
                  <>
                    <Button variant="outline" onClick={() => navigate('/login')} className="flex-1">Sign In</Button>
                    <Button onClick={() => openWhatsApp()} className="flex-1 bg-green-500 hover:bg-green-600">WhatsApp</Button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </nav>

      {/* Hero Section */}
      <section ref={heroRef} className="relative min-h-screen flex items-center pt-16">
        {/* Admin Edit Button for Hero */}
        {editMode && (
          <button
            onClick={() => setEditingHero(true)}
            className="absolute top-20 right-4 z-20 p-3 bg-white/90 backdrop-blur-sm rounded-xl shadow-lg hover:bg-white transition-colors"
          >
            <Edit2 className="w-5 h-5 text-primary" />
          </button>
        )}

        <div className="absolute inset-0 overflow-hidden">
          {defaultHeroImages.map((img, idx) => (
            <div
              key={idx}
              className={`absolute inset-0 transition-opacity duration-1000 ${idx === currentHeroImage ? 'opacity-100' : 'opacity-0'}`}
            >
              <img src={img} alt="" className="w-full h-full object-cover" />
            </div>
          ))}
          <div className="absolute inset-0 bg-gradient-to-r from-primary-900/95 via-primary-900/80 to-primary-900/60" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="max-w-3xl">
            <Badge className="mb-6 bg-secondary/20 text-secondary border-secondary/30 text-sm px-4 py-1">
              <Sparkles className="w-4 h-4 mr-2" />
              {config?.hero?.badge_text || "Eswatini's Premier Swim Academy"}
            </Badge>
            
            <h1 className="font-heading text-4xl sm:text-5xl lg:text-6xl font-bold text-white mb-6 leading-tight">
              {config?.hero?.headline_line1 || 'Drowning Prevention &'}<br />
              <span className="text-secondary">{config?.hero?.headline_line2 || 'Water Safety'}</span>
            </h1>
            
            <p className="text-lg sm:text-xl text-white/80 mb-8 leading-relaxed">
              {config?.hero?.description || 'Developing confident swimmers through professional instruction. Join thousands of families who trust Eswatini Seals for quality swimming education and drowning prevention.'}
            </p>

            <div className="flex flex-col sm:flex-row gap-4">
              <Button 
                size="lg" 
                onClick={() => scrollToSection(programsRef)}
                className="bg-secondary hover:bg-secondary-600 text-primary-900 font-semibold text-lg px-8 py-6 rounded-xl shadow-lg hover:shadow-xl transition-all"
              >
                {config?.hero?.cta_primary_label || 'Enroll Now'}
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
              <Button 
                size="lg" 
                variant="outline"
                onClick={() => openWhatsApp()}
                className="border-2 border-white text-white hover:bg-white hover:text-primary-900 font-semibold text-lg px-8 py-6 rounded-xl"
              >
                <Phone className="w-5 h-5 mr-2" />
                {config?.hero?.cta_secondary_label || 'Contact Us'}
              </Button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-6 mt-12 pt-8 border-t border-white/20">
              <div>
                <p className="text-3xl sm:text-4xl font-bold text-secondary">{config?.hero?.stats?.students || '500+'}</p>
                <p className="text-white/70 text-sm">{config?.hero?.stats?.students_label || 'Students Trained'}</p>
              </div>
              <div>
                <p className="text-3xl sm:text-4xl font-bold text-secondary">{config?.hero?.stats?.schools || '15+'}</p>
                <p className="text-white/70 text-sm">{config?.hero?.stats?.schools_label || 'Partner Schools'}</p>
              </div>
              <div>
                <p className="text-3xl sm:text-4xl font-bold text-secondary">{config?.hero?.stats?.locations || '4'}</p>
                <p className="text-white/70 text-sm">{config?.hero?.stats?.locations_label || 'Locations'}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 flex gap-2">
          {defaultHeroImages.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setCurrentHeroImage(idx)}
              className={`w-2 h-2 rounded-full transition-all ${idx === currentHeroImage ? 'bg-secondary w-8' : 'bg-white/50'}`}
            />
          ))}
        </div>
      </section>

      {/* Programs Section */}
      <section ref={programsRef} className="py-20 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <Badge className="mb-4 bg-primary/10 text-primary">Our Programs</Badge>
            <h2 className="font-heading text-3xl sm:text-4xl font-bold text-slate-900 mb-4">
              Swimming Programs for Everyone
            </h2>
            <p className="text-slate-600 max-w-2xl mx-auto">
              From holiday intensives to weekly lessons, we have programs designed for all ages and skill levels.
            </p>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap justify-center gap-3 mb-8">
            <Badge 
              variant={locationFilter === 'all' ? 'default' : 'outline'}
              className="cursor-pointer px-4 py-2"
              onClick={() => setLocationFilter('all')}
            >
              All Locations
            </Badge>
            {['Mbabane', 'Ezulwini', 'Manzini', 'Nhlangano'].map(loc => (
              <Badge 
                key={loc}
                variant={locationFilter === loc ? 'default' : 'outline'}
                className="cursor-pointer px-4 py-2"
                onClick={() => setLocationFilter(loc)}
              >
                {loc}
              </Badge>
            ))}
          </div>

          {/* Program Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {filteredPrograms.map((program) => (
              <Card key={program.id} className="group overflow-hidden hover:shadow-xl transition-all duration-300 border-0 relative">
                {editMode && (
                  <button
                    onClick={() => setEditingProgram({...program})}
                    className="absolute top-4 right-4 z-10 p-2 bg-white rounded-lg shadow-md hover:bg-slate-50"
                  >
                    <Edit2 className="w-4 h-4 text-primary" />
                  </button>
                )}
                
                {/* Program Image/Video Placeholder */}
                {program.image_url && (
                  <div className="relative h-48 overflow-hidden">
                    <img src={program.image_url} alt={program.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                    {program.video_url && (
                      <div className="absolute inset-0 bg-black/30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <Play className="w-12 h-12 text-white" />
                      </div>
                    )}
                    {editMode && !program.image_url && (
                      <div className="absolute inset-0 bg-slate-100 flex items-center justify-center">
                        <div className="text-center text-slate-400">
                          <Image className="w-8 h-8 mx-auto mb-2" />
                          <p className="text-sm">Add Image</p>
                        </div>
                      </div>
                    )}
                  </div>
                )}
                
                <div className={`h-3 bg-gradient-to-r ${program.id === 'holiday' ? 'from-blue-500 to-cyan-500' : program.id === 'saturday' ? 'from-teal-500 to-emerald-500' : 'from-purple-500 to-pink-500'}`} />
                <CardContent className="p-6">
                  <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${program.id === 'holiday' ? 'from-blue-500 to-cyan-500' : program.id === 'saturday' ? 'from-teal-500 to-emerald-500' : 'from-purple-500 to-pink-500'} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                    {program.id === 'holiday' ? <Calendar className="w-7 h-7 text-white" /> : program.id === 'saturday' ? <Clock className="w-7 h-7 text-white" /> : <Users className="w-7 h-7 text-white" />}
                  </div>
                  
                  <h3 className="font-heading text-xl font-bold text-slate-900 mb-2">{program.name}</h3>
                  <p className="text-slate-600 text-sm mb-4">{program.description}</p>
                  
                  <div className="space-y-2 mb-4">
                    <div className="flex items-center text-sm text-slate-500">
                      <Users className="w-4 h-4 mr-2" />
                      {program.ages}
                    </div>
                    <div className="flex items-center text-sm text-slate-500">
                      <Clock className="w-4 h-4 mr-2" />
                      {program.duration} • {program.schedule}
                    </div>
                    <div className="flex items-center text-sm text-slate-500">
                      <MapPin className="w-4 h-4 mr-2" />
                      {program.locations?.join(', ')}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 mb-4">
                    {program.focus?.map((f, i) => (
                      <Badge key={i} variant="secondary" className="text-xs">{f}</Badge>
                    ))}
                  </div>

                  {/* Flyer Download */}
                  {program.flyer_url && (
                    <a href={program.flyer_url} target="_blank" rel="noopener noreferrer" className="flex items-center text-sm text-primary hover:underline mb-4">
                      <Download className="w-4 h-4 mr-1" />
                      Download Flyer
                    </a>
                  )}

                  <div className="flex items-center justify-between pt-4 border-t">
                    <span className="text-2xl font-bold text-primary">{program.fee}</span>
                    <Button onClick={() => handleEnroll(program.id)} size="sm">
                      Enroll <ChevronRight className="w-4 h-4 ml-1" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section ref={featuresRef} className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <Badge className="mb-4 bg-secondary/10 text-secondary">Why Choose Us</Badge>
            <h2 className="font-heading text-3xl sm:text-4xl font-bold text-slate-900 mb-4">
              Features & Benefits
            </h2>
            <p className="text-slate-600 max-w-2xl mx-auto">
              We combine world-class instruction with modern technology to deliver the best swimming education.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {config?.features?.map((feature, idx) => {
              const IconComponent = iconMap[feature.icon] || Shield;
              const colorClasses = ['bg-red-100 text-red-600', 'bg-amber-100 text-amber-600', 'bg-blue-100 text-blue-600', 'bg-green-100 text-green-600', 'bg-purple-100 text-purple-600', 'bg-pink-100 text-pink-600'];
              
              return (
                <div key={feature.id || idx} className="group p-6 rounded-2xl bg-slate-50 hover:bg-white hover:shadow-xl transition-all duration-300 relative">
                  {editMode && (
                    <button
                      onClick={() => setEditingFeature({...feature})}
                      className="absolute top-4 right-4 p-2 bg-white rounded-lg shadow-md hover:bg-slate-50 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Edit2 className="w-4 h-4 text-primary" />
                    </button>
                  )}
                  
                  {feature.image_url ? (
                    <img src={feature.image_url} alt={feature.title} className="w-14 h-14 rounded-2xl object-cover mb-4" />
                  ) : (
                    <div className={`w-14 h-14 rounded-2xl ${colorClasses[idx % 6]} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                      <IconComponent className="w-7 h-7" />
                    </div>
                  )}
                  <h3 className="font-heading text-lg font-bold text-slate-900 mb-2">{feature.title}</h3>
                  <p className="text-slate-600 text-sm">{feature.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* App Integration Section */}
      <section ref={appRef} className="py-20 bg-gradient-to-br from-primary-900 via-primary to-primary-600">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <Badge className="mb-4 bg-white/20 text-white border-white/30">Swim Academy App</Badge>
              <h2 className="font-heading text-3xl sm:text-4xl font-bold text-white mb-6">
                Track Progress with Our Management System
              </h2>
              <p className="text-white/80 mb-8">
                Our comprehensive app allows parents, coaches, and administrators to track student progress, 
                manage lessons, and download certificates - all in one place.
              </p>

              <div className="grid grid-cols-2 gap-4 mb-8">
                {roleAccessData.slice(0, 4).map((role, idx) => (
                  <div key={idx} className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
                    <div className="flex items-center gap-3 mb-2">
                      <div className={`w-8 h-8 rounded-lg ${role.color} flex items-center justify-center`}>
                        <role.icon className="w-4 h-4 text-white" />
                      </div>
                      <span className="font-semibold text-white text-sm">{role.role}</span>
                    </div>
                    <p className="text-white/70 text-xs">{role.description}</p>
                  </div>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row gap-4">
                <Button 
                  size="lg" 
                  onClick={() => {
                    const targetUrl = isAuthenticated && !LIVE_APP_URL ? '/dashboard' : '/login';
                    if (LIVE_APP_URL) {
                      window.open(`${LIVE_APP_URL}${targetUrl}`, '_blank');
                    } else {
                      navigate(targetUrl);
                    }
                  }}
                  className="bg-white text-primary hover:bg-white/90"
                >
                  {isAuthenticated && !LIVE_APP_URL ? 'Go to Dashboard' : 'Access App'}
                  <ExternalLink className="w-4 h-4 ml-2" />
                </Button>
                {(!isAuthenticated || LIVE_APP_URL) && (
                  <Button 
                    size="lg" 
                    variant="outline"
                    onClick={() => {
                      if (LIVE_APP_URL) {
                        window.open(`${LIVE_APP_URL}/register`, '_blank');
                      } else {
                        navigate('/register');
                      }
                    }}
                    className="border-white text-white hover:bg-white/20"
                  >
                    Register as Parent
                  </Button>
                )}
              </div>
            </div>

            {/* App Preview */}
            <div className="relative">
              <div className="bg-white rounded-3xl shadow-2xl p-6 transform hover:scale-105 transition-transform duration-500">
                <div className="flex items-center gap-3 mb-4 pb-4 border-b">
                  <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
                    <Waves className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h4 className="font-heading font-bold text-slate-900">Dashboard</h4>
                    <p className="text-xs text-slate-500">Real-time progress tracking</p>
                  </div>
                </div>
                
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-green-50 border border-green-200">
                    <div className="flex items-center gap-2 text-green-700 font-medium text-sm mb-1">
                      <CheckCircle className="w-4 h-4" />
                      Certificate Approved!
                    </div>
                    <p className="text-xs text-green-600">Your Learn to Swim certificate is ready for download.</p>
                  </div>
                  
                  <div className="p-4 rounded-xl bg-blue-50 border border-blue-200">
                    <div className="flex items-center gap-2 text-blue-700 font-medium text-sm mb-1">
                      <Calendar className="w-4 h-4" />
                      Upcoming Lesson
                    </div>
                    <p className="text-xs text-blue-600">Saturday, 10:00 AM - Mbabane Pool</p>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50">
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-slate-600">Progress</span>
                      <span className="font-semibold text-primary">80%</span>
                    </div>
                    <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div className="h-full bg-primary rounded-full" style={{ width: '80%' }} />
                    </div>
                    <p className="text-xs text-slate-500 mt-2">8 of 10 lessons completed</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Certificate Preview Section */}
      <section className="py-20 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <Badge className="mb-4 bg-amber-100 text-amber-700">Official Recognition</Badge>
            <h2 className="font-heading text-3xl sm:text-4xl font-bold text-slate-900 mb-4">
              Earn Your Certificate
            </h2>
            <p className="text-slate-600 max-w-2xl mx-auto">
              Upon program completion and admin approval, receive your official Eswatini Seals certificate.
            </p>
          </div>

          <div className="max-w-3xl mx-auto">
            <div className="bg-gradient-to-br from-primary-50 via-white to-secondary-50 rounded-3xl p-8 shadow-xl border-4 border-primary/20">
              <div className="text-center space-y-4">
                <div className="flex justify-center">
                  <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center">
                    {config?.logo_url ? (
                      <img src={config.logo_url} alt="Logo" className="w-12 h-12 object-contain" />
                    ) : (
                      <Award className="w-10 h-10 text-primary" />
                    )}
                  </div>
                </div>
                <h3 className="font-heading text-2xl font-bold text-primary">Certificate of Completion</h3>
                <p className="text-slate-500">This is to certify that</p>
                <p className="font-heading text-3xl font-bold text-slate-900">[Student Name]</p>
                <p className="text-slate-500">has successfully completed the</p>
                <p className="font-heading text-xl font-semibold text-primary">Learn to Swim - Beginners Program</p>
                <div className="grid grid-cols-3 gap-4 pt-6 border-t">
                  <div>
                    <p className="text-xs text-slate-500">Coach</p>
                    <p className="font-medium text-sm">[Coach Name]</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Date</p>
                    <p className="font-medium text-sm">[Issue Date]</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Certificate ID</p>
                    <p className="font-medium text-sm font-mono">[CERT-XXXX]</p>
                  </div>
                </div>
                <div className="pt-4 border-t border-dashed">
                  <p className="text-xs text-slate-400 italic">Eswatini Seals Swim Academy</p>
                  <p className="text-xs text-slate-400">Digital Signature</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section ref={testimonialsRef} className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <Badge className="mb-4 bg-pink-100 text-pink-700">Testimonials</Badge>
            <h2 className="font-heading text-3xl sm:text-4xl font-bold text-slate-900 mb-4">
              What Parents Say
            </h2>
            {editMode && (
              <Button 
                onClick={() => { setAddingTestimonial(true); setEditingTestimonial({ id: '', name: '', role: '', text: '', rating: 5, image_url: '' }); }}
                variant="outline"
                className="mt-4"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Testimonial
              </Button>
            )}
          </div>

          <div className="relative max-w-4xl mx-auto">
            <div className="overflow-hidden">
              {config?.testimonials?.map((testimonial, idx) => (
                <div
                  key={testimonial.id || idx}
                  className={`transition-all duration-500 ${idx === currentTestimonial ? 'opacity-100' : 'opacity-0 absolute inset-0'}`}
                >
                  <Card className="bg-slate-50 border-0 relative">
                    {editMode && (
                      <div className="absolute top-4 right-4 flex gap-2">
                        <button onClick={() => setEditingTestimonial({...testimonial})} className="p-2 bg-white rounded-lg shadow-md hover:bg-slate-50">
                          <Edit2 className="w-4 h-4 text-primary" />
                        </button>
                        <button onClick={() => deleteTestimonial(testimonial.id)} className="p-2 bg-white rounded-lg shadow-md hover:bg-red-50">
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </button>
                      </div>
                    )}
                    <CardContent className="p-8 text-center">
                      <div className="flex justify-center mb-4">
                        {[...Array(testimonial.rating || 5)].map((_, i) => (
                          <Star key={i} className="w-5 h-5 text-amber-400 fill-amber-400" />
                        ))}
                      </div>
                      <p className="text-lg text-slate-700 mb-6 italic">&ldquo;{testimonial.text}&rdquo;</p>
                      <div className="flex items-center justify-center gap-4">
                        {testimonial.image_url ? (
                          <img src={testimonial.image_url} alt={testimonial.name} className="w-14 h-14 rounded-full object-cover" />
                        ) : (
                          <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center">
                            <Users className="w-6 h-6 text-primary" />
                          </div>
                        )}
                        <div className="text-left">
                          <p className="font-semibold text-slate-900">{testimonial.name}</p>
                          <p className="text-sm text-slate-500">{testimonial.role}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              ))}
            </div>

            <div className="flex justify-center gap-2 mt-6">
              {config?.testimonials?.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setCurrentTestimonial(idx)}
                  className={`w-2 h-2 rounded-full transition-all ${idx === currentTestimonial ? 'bg-primary w-8' : 'bg-slate-300'}`}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Locations Section */}
      <section ref={locationsRef} className="py-20 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <Badge className="mb-4 bg-blue-100 text-blue-700">Our Locations</Badge>
            <h2 className="font-heading text-3xl sm:text-4xl font-bold text-slate-900 mb-4">
              Find a Pool Near You
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {config?.locations?.map((location, idx) => (
              <Card key={location.id || idx} className="hover:shadow-xl transition-all duration-300 border-0 overflow-hidden relative">
                {editMode && (
                  <button
                    onClick={() => setEditingLocation({...location})}
                    className="absolute top-4 right-4 z-10 p-2 bg-white rounded-lg shadow-md hover:bg-slate-50"
                  >
                    <Edit2 className="w-4 h-4 text-primary" />
                  </button>
                )}
                <div className="h-2 bg-gradient-to-r from-primary to-secondary" />
                <CardContent className="p-6">
                  <h3 className="font-heading text-lg font-bold text-slate-900 mb-3">{location.name}</h3>
                  
                  <div className="space-y-2 text-sm mb-4">
                    <div className="flex items-start gap-2 text-slate-600">
                      <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" />
                      <span>{location.address}</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-600">
                      <Phone className="w-4 h-4 flex-shrink-0" />
                      <span>{location.phone}</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-600">
                      <Clock className="w-4 h-4 flex-shrink-0" />
                      <span>{location.schedule}</span>
                    </div>
                  </div>

                  <div className="mb-4">
                    <p className="text-xs font-medium text-slate-500 mb-2">Programs:</p>
                    <div className="flex flex-wrap gap-1">
                      {location.programs?.map((prog, i) => (
                        <Badge key={i} variant="secondary" className="text-xs">{prog}</Badge>
                      ))}
                    </div>
                  </div>

                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="w-full"
                    onClick={() => location.map_url && window.open(location.map_url, '_blank')}
                  >
                    <MapPin className="w-4 h-4 mr-2" />
                    View on Map
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section ref={contactRef} className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
            <div>
              <div className="flex items-center justify-between mb-4">
                <Badge className="bg-green-100 text-green-700">Get in Touch</Badge>
                {editMode && (
                  <button onClick={() => setEditingContact(true)} className="p-2 bg-slate-100 rounded-lg hover:bg-slate-200">
                    <Edit2 className="w-4 h-4 text-primary" />
                  </button>
                )}
              </div>
              <h2 className="font-heading text-3xl sm:text-4xl font-bold text-slate-900 mb-6">
                Contact Us
              </h2>
              <p className="text-slate-600 mb-8">
                Ready to start your swimming journey? Contact us today to enroll or learn more about our programs.
              </p>

              <div className="space-y-6">
                <a 
                  href={`https://wa.me/${(config?.contact?.whatsapp || '26876817515').replace(/\s/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-4 p-4 rounded-xl bg-green-50 hover:bg-green-100 transition-colors group"
                >
                  <div className="w-12 h-12 rounded-xl bg-green-500 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <MessageCircle className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">WhatsApp</p>
                    <p className="text-green-600">{config?.contact?.whatsapp || '7681 7515'}</p>
                  </div>
                </a>

                <a 
                  href={`tel:${config?.contact?.phone || '+26876817515'}`}
                  className="flex items-center gap-4 p-4 rounded-xl bg-blue-50 hover:bg-blue-100 transition-colors group"
                >
                  <div className="w-12 h-12 rounded-xl bg-blue-500 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Phone className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">Phone</p>
                    <p className="text-blue-600">{config?.contact?.phone || '+268 7681 7515'}</p>
                  </div>
                </a>

                <a 
                  href={`mailto:${config?.contact?.email || 'info@eswatiniseals.com'}`}
                  className="flex items-center gap-4 p-4 rounded-xl bg-purple-50 hover:bg-purple-100 transition-colors group"
                >
                  <div className="w-12 h-12 rounded-xl bg-purple-500 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Mail className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">Email</p>
                    <p className="text-purple-600">{config?.contact?.email || 'info@eswatiniseals.com'}</p>
                  </div>
                </a>
              </div>

              <div className="mt-8">
                <p className="font-semibold text-slate-900 mb-4">Follow Us</p>
                <div className="flex gap-4">
                  <a href={config?.contact?.facebook || 'https://facebook.com'} target="_blank" rel="noopener noreferrer" className="w-12 h-12 rounded-xl bg-slate-100 hover:bg-blue-100 flex items-center justify-center transition-colors">
                    <Facebook className="w-5 h-5 text-slate-600 hover:text-blue-600" />
                  </a>
                  <a href={config?.contact?.instagram || 'https://instagram.com'} target="_blank" rel="noopener noreferrer" className="w-12 h-12 rounded-xl bg-slate-100 hover:bg-pink-100 flex items-center justify-center transition-colors">
                    <Instagram className="w-5 h-5 text-slate-600 hover:text-pink-600" />
                  </a>
                  <a href={config?.contact?.tiktok || 'https://tiktok.com'} target="_blank" rel="noopener noreferrer" className="w-12 h-12 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-colors">
                    <svg className="w-5 h-5 text-slate-600" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"/>
                    </svg>
                  </a>
                </div>
              </div>
            </div>

            <Card className="border-0 shadow-xl">
              <CardContent className="p-8">
                <h3 className="font-heading text-xl font-bold text-slate-900 mb-6">Send us a Message</h3>
                <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); openWhatsApp(`Hi, my name is ${contactForm.name}. ${contactForm.message}`); }}>
                  <div>
                    <Input 
                      placeholder="Your Name"
                      value={contactForm.name}
                      onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                    />
                  </div>
                  <div>
                    <Input 
                      type="email"
                      placeholder="Your Email"
                      value={contactForm.email}
                      onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                    />
                  </div>
                  <div>
                    <Textarea 
                      placeholder="Your Message"
                      rows={4}
                      value={contactForm.message}
                      onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                    />
                  </div>
                  <Button type="submit" className="w-full" size="lg">
                    Send Message
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-900 text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
            <div className="col-span-1 md:col-span-2">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
                  {config?.logo_url ? (
                    <img src={config.logo_url} alt="Logo" className="w-6 h-6 object-contain" />
                  ) : (
                    <Waves className="w-6 h-6 text-white" />
                  )}
                </div>
                <div>
                  <h4 className="font-heading font-bold text-lg">{config?.hero?.academy_name || 'Eswatini Seals'}</h4>
                  <p className="text-xs text-slate-400">{config?.hero?.academy_subtitle || 'Swim Academy'}</p>
                </div>
              </div>
              <p className="text-slate-400 text-sm max-w-md">
                Developing confident swimmers through professional instruction. 
                Drowning prevention and water safety for all ages.
              </p>
            </div>

            <div>
              <h5 className="font-semibold mb-4">Quick Links</h5>
              <ul className="space-y-2 text-sm text-slate-400">
                <li><button onClick={() => scrollToSection(programsRef)} className="hover:text-white transition-colors">Programs</button></li>
                <li><button onClick={() => scrollToSection(locationsRef)} className="hover:text-white transition-colors">Locations</button></li>
                <li><button onClick={() => scrollToSection(contactRef)} className="hover:text-white transition-colors">Contact</button></li>
                <li><button onClick={() => navigate('/login')} className="hover:text-white transition-colors">Sign In</button></li>
              </ul>
            </div>

            <div>
              <h5 className="font-semibold mb-4">Contact</h5>
              <ul className="space-y-2 text-sm text-slate-400">
                <li className="flex items-center gap-2">
                  <Phone className="w-4 h-4" />
                  {config?.contact?.phone || '+268 7681 7515'}
                </li>
                <li className="flex items-center gap-2">
                  <Mail className="w-4 h-4" />
                  {config?.contact?.email || 'info@eswatiniseals.com'}
                </li>
                <li className="flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  Mbabane, Eswatini
                </li>
              </ul>
            </div>
          </div>

          <div className="border-t border-slate-800 pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-sm text-slate-400">
              © {new Date().getFullYear()} {config?.hero?.academy_name || 'Eswatini Seals'} {config?.hero?.academy_subtitle || 'Swim Academy'}. All rights reserved.
            </p>
            <div className="flex gap-4">
              <a href={config?.contact?.facebook || 'https://facebook.com'} target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-white transition-colors">
                <Facebook className="w-5 h-5" />
              </a>
              <a href={config?.contact?.instagram || 'https://instagram.com'} target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-white transition-colors">
                <Instagram className="w-5 h-5" />
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* Edit Program Dialog */}
      <Dialog open={!!editingProgram} onOpenChange={(open) => !open && setEditingProgram(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Program</DialogTitle>
          </DialogHeader>
          {editingProgram && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Program Name</Label>
                  <Input value={editingProgram.name} onChange={(e) => setEditingProgram({ ...editingProgram, name: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Fee</Label>
                  <Input value={editingProgram.fee} onChange={(e) => setEditingProgram({ ...editingProgram, fee: e.target.value })} />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea value={editingProgram.description} onChange={(e) => setEditingProgram({ ...editingProgram, description: e.target.value })} rows={3} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Duration</Label>
                  <Input value={editingProgram.duration} onChange={(e) => setEditingProgram({ ...editingProgram, duration: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Schedule</Label>
                  <Input value={editingProgram.schedule} onChange={(e) => setEditingProgram({ ...editingProgram, schedule: e.target.value })} />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Age Group</Label>
                <Input value={editingProgram.ages} onChange={(e) => setEditingProgram({ ...editingProgram, ages: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Locations (comma separated)</Label>
                <Input value={editingProgram.locations?.join(', ')} onChange={(e) => setEditingProgram({ ...editingProgram, locations: e.target.value.split(',').map(l => l.trim()) })} />
              </div>
              <div className="space-y-2">
                <Label>Focus Areas (comma separated)</Label>
                <Input value={editingProgram.focus?.join(', ')} onChange={(e) => setEditingProgram({ ...editingProgram, focus: e.target.value.split(',').map(f => f.trim()) })} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Image URL</Label>
                  <Input value={editingProgram.image_url || ''} onChange={(e) => setEditingProgram({ ...editingProgram, image_url: e.target.value })} placeholder="https://..." />
                </div>
                <div className="space-y-2">
                  <Label>Flyer URL</Label>
                  <Input value={editingProgram.flyer_url || ''} onChange={(e) => setEditingProgram({ ...editingProgram, flyer_url: e.target.value })} placeholder="https://..." />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Video URL (optional)</Label>
                <Input value={editingProgram.video_url || ''} onChange={(e) => setEditingProgram({ ...editingProgram, video_url: e.target.value })} placeholder="https://..." />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingProgram(null)}>Cancel</Button>
            <Button onClick={() => saveProgram(editingProgram)} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Location Dialog */}
      <Dialog open={!!editingLocation} onOpenChange={(open) => !open && setEditingLocation(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Location</DialogTitle>
          </DialogHeader>
          {editingLocation && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Location Name</Label>
                <Input value={editingLocation.name} onChange={(e) => setEditingLocation({ ...editingLocation, name: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Address</Label>
                <Input value={editingLocation.address} onChange={(e) => setEditingLocation({ ...editingLocation, address: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input value={editingLocation.phone} onChange={(e) => setEditingLocation({ ...editingLocation, phone: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Schedule</Label>
                <Input value={editingLocation.schedule} onChange={(e) => setEditingLocation({ ...editingLocation, schedule: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Programs (comma separated)</Label>
                <Input value={editingLocation.programs?.join(', ')} onChange={(e) => setEditingLocation({ ...editingLocation, programs: e.target.value.split(',').map(p => p.trim()) })} />
              </div>
              <div className="space-y-2">
                <Label>Map URL</Label>
                <Input value={editingLocation.map_url || ''} onChange={(e) => setEditingLocation({ ...editingLocation, map_url: e.target.value })} placeholder="https://maps.google.com/..." />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingLocation(null)}>Cancel</Button>
            <Button onClick={() => saveLocation(editingLocation)} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Testimonial Dialog */}
      <Dialog open={!!editingTestimonial} onOpenChange={(open) => { if (!open) { setEditingTestimonial(null); setAddingTestimonial(false); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{addingTestimonial ? 'Add Testimonial' : 'Edit Testimonial'}</DialogTitle>
          </DialogHeader>
          {editingTestimonial && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Name</Label>
                  <Input value={editingTestimonial.name} onChange={(e) => setEditingTestimonial({ ...editingTestimonial, name: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Role</Label>
                  <Input value={editingTestimonial.role} onChange={(e) => setEditingTestimonial({ ...editingTestimonial, role: e.target.value })} placeholder="e.g., Parent, Adult Learner" />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Testimonial Text</Label>
                <Textarea value={editingTestimonial.text} onChange={(e) => setEditingTestimonial({ ...editingTestimonial, text: e.target.value })} rows={4} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Rating (1-5)</Label>
                  <Input type="number" min="1" max="5" value={editingTestimonial.rating} onChange={(e) => setEditingTestimonial({ ...editingTestimonial, rating: parseInt(e.target.value) || 5 })} />
                </div>
                <div className="space-y-2">
                  <Label>Image URL</Label>
                  <Input value={editingTestimonial.image_url || ''} onChange={(e) => setEditingTestimonial({ ...editingTestimonial, image_url: e.target.value })} placeholder="https://..." />
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => { setEditingTestimonial(null); setAddingTestimonial(false); }}>Cancel</Button>
            <Button onClick={() => saveTestimonial(editingTestimonial)} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Feature Dialog */}
      <Dialog open={!!editingFeature} onOpenChange={(open) => !open && setEditingFeature(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Feature</DialogTitle>
          </DialogHeader>
          {editingFeature && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Title</Label>
                <Input value={editingFeature.title} onChange={(e) => setEditingFeature({ ...editingFeature, title: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea value={editingFeature.description} onChange={(e) => setEditingFeature({ ...editingFeature, description: e.target.value })} rows={3} />
              </div>
              <div className="space-y-2">
                <Label>Icon (Shield, Award, Users, Heart, etc.)</Label>
                <Input value={editingFeature.icon} onChange={(e) => setEditingFeature({ ...editingFeature, icon: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Image URL (optional - replaces icon)</Label>
                <Input value={editingFeature.image_url || ''} onChange={(e) => setEditingFeature({ ...editingFeature, image_url: e.target.value })} placeholder="https://..." />
              </div>
              <div className="space-y-2">
                <Label>Video URL (optional)</Label>
                <Input value={editingFeature.video_url || ''} onChange={(e) => setEditingFeature({ ...editingFeature, video_url: e.target.value })} placeholder="https://..." />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingFeature(null)}>Cancel</Button>
            <Button onClick={() => saveFeature(editingFeature)} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Contact Dialog */}
      <Dialog open={editingContact} onOpenChange={setEditingContact}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Contact Information</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>WhatsApp Number</Label>
              <Input 
                value={config?.contact?.whatsapp || ''} 
                onChange={(e) => setConfig({ ...config, contact: { ...config?.contact, whatsapp: e.target.value } })}
                placeholder="7681 7515"
              />
            </div>
            <div className="space-y-2">
              <Label>Phone</Label>
              <Input 
                value={config?.contact?.phone || ''} 
                onChange={(e) => setConfig({ ...config, contact: { ...config?.contact, phone: e.target.value } })}
                placeholder="+268 7681 7515"
              />
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input 
                value={config?.contact?.email || ''} 
                onChange={(e) => setConfig({ ...config, contact: { ...config?.contact, email: e.target.value } })}
                placeholder="info@eswatiniseals.com"
              />
            </div>
            <div className="space-y-2">
              <Label>Facebook URL</Label>
              <Input 
                value={config?.contact?.facebook || ''} 
                onChange={(e) => setConfig({ ...config, contact: { ...config?.contact, facebook: e.target.value } })}
              />
            </div>
            <div className="space-y-2">
              <Label>Instagram URL</Label>
              <Input 
                value={config?.contact?.instagram || ''} 
                onChange={(e) => setConfig({ ...config, contact: { ...config?.contact, instagram: e.target.value } })}
              />
            </div>
            <div className="space-y-2">
              <Label>TikTok URL</Label>
              <Input 
                value={config?.contact?.tiktok || ''} 
                onChange={(e) => setConfig({ ...config, contact: { ...config?.contact, tiktok: e.target.value } })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingContact(false)}>Cancel</Button>
            <Button onClick={() => saveContact(config?.contact)} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Hero Dialog */}
      <Dialog open={editingHero} onOpenChange={setEditingHero}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Hero Section</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {/* Academy Name & Subtitle */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Academy Name</Label>
                <Input 
                  value={config?.hero?.academy_name || ''} 
                  onChange={(e) => setConfig({ 
                    ...config, 
                    hero: { ...config?.hero, academy_name: e.target.value } 
                  })}
                  placeholder="Eswatini Seals"
                />
              </div>
              <div className="space-y-2">
                <Label>Academy Subtitle</Label>
                <Input 
                  value={config?.hero?.academy_subtitle || ''} 
                  onChange={(e) => setConfig({ 
                    ...config, 
                    hero: { ...config?.hero, academy_subtitle: e.target.value } 
                  })}
                  placeholder="Swim Academy"
                />
              </div>
            </div>

            {/* Badge Text */}
            <div className="space-y-2">
              <Label>Badge Text (above headline)</Label>
              <Input 
                value={config?.hero?.badge_text || ''} 
                onChange={(e) => setConfig({ 
                  ...config, 
                  hero: { ...config?.hero, badge_text: e.target.value } 
                })}
                placeholder="Eswatini's Premier Swim Academy"
              />
            </div>

            {/* Headline */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Headline Line 1</Label>
                <Input 
                  value={config?.hero?.headline_line1 || ''} 
                  onChange={(e) => setConfig({ 
                    ...config, 
                    hero: { ...config?.hero, headline_line1: e.target.value } 
                  })}
                  placeholder="Drowning Prevention &"
                />
              </div>
              <div className="space-y-2">
                <Label>Headline Line 2 (highlighted)</Label>
                <Input 
                  value={config?.hero?.headline_line2 || ''} 
                  onChange={(e) => setConfig({ 
                    ...config, 
                    hero: { ...config?.hero, headline_line2: e.target.value } 
                  })}
                  placeholder="Water Safety"
                />
              </div>
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label>Description Text</Label>
              <Textarea 
                value={config?.hero?.description || ''} 
                onChange={(e) => setConfig({ 
                  ...config, 
                  hero: { ...config?.hero, description: e.target.value } 
                })}
                placeholder="Developing confident swimmers through professional instruction..."
                rows={3}
              />
            </div>

            {/* CTA Buttons */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Primary Button Label</Label>
                <Input 
                  value={config?.hero?.cta_primary_label || ''} 
                  onChange={(e) => setConfig({ 
                    ...config, 
                    hero: { ...config?.hero, cta_primary_label: e.target.value } 
                  })}
                  placeholder="Enroll Now"
                />
              </div>
              <div className="space-y-2">
                <Label>Secondary Button Label</Label>
                <Input 
                  value={config?.hero?.cta_secondary_label || ''} 
                  onChange={(e) => setConfig({ 
                    ...config, 
                    hero: { ...config?.hero, cta_secondary_label: e.target.value } 
                  })}
                  placeholder="Contact Us"
                />
              </div>
            </div>

            {/* Stats */}
            <div className="border-t pt-4">
              <Label className="text-base font-semibold">Statistics</Label>
              <div className="grid grid-cols-3 gap-4 mt-3">
                <div className="space-y-2">
                  <Label className="text-xs">Students Count</Label>
                  <Input 
                    value={config?.hero?.stats?.students || ''} 
                    onChange={(e) => setConfig({ 
                      ...config, 
                      hero: { 
                        ...config?.hero, 
                        stats: { ...config?.hero?.stats, students: e.target.value } 
                      } 
                    })}
                    placeholder="500+"
                  />
                  <Input 
                    value={config?.hero?.stats?.students_label || ''} 
                    onChange={(e) => setConfig({ 
                      ...config, 
                      hero: { 
                        ...config?.hero, 
                        stats: { ...config?.hero?.stats, students_label: e.target.value } 
                      } 
                    })}
                    placeholder="Students Trained"
                    className="text-xs"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs">Schools Count</Label>
                  <Input 
                    value={config?.hero?.stats?.schools || ''} 
                    onChange={(e) => setConfig({ 
                      ...config, 
                      hero: { 
                        ...config?.hero, 
                        stats: { ...config?.hero?.stats, schools: e.target.value } 
                      } 
                    })}
                    placeholder="15+"
                  />
                  <Input 
                    value={config?.hero?.stats?.schools_label || ''} 
                    onChange={(e) => setConfig({ 
                      ...config, 
                      hero: { 
                        ...config?.hero, 
                        stats: { ...config?.hero?.stats, schools_label: e.target.value } 
                      } 
                    })}
                    placeholder="Partner Schools"
                    className="text-xs"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs">Locations Count</Label>
                  <Input 
                    value={config?.hero?.stats?.locations || ''} 
                    onChange={(e) => setConfig({ 
                      ...config, 
                      hero: { 
                        ...config?.hero, 
                        stats: { ...config?.hero?.stats, locations: e.target.value } 
                      } 
                    })}
                    placeholder="4"
                  />
                  <Input 
                    value={config?.hero?.stats?.locations_label || ''} 
                    onChange={(e) => setConfig({ 
                      ...config, 
                      hero: { 
                        ...config?.hero, 
                        stats: { ...config?.hero?.stats, locations_label: e.target.value } 
                      } 
                    })}
                    placeholder="Locations"
                    className="text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Logo URL */}
            <div className="border-t pt-4">
              <div className="space-y-2">
                <Label>Logo Image URL (optional)</Label>
                <Input 
                  value={config?.logo_url || ''} 
                  onChange={(e) => setConfig({ 
                    ...config, 
                    logo_url: e.target.value,
                    hero: { ...config?.hero, logo_url: e.target.value }
                  })}
                  placeholder="https://example.com/logo.png"
                />
                <p className="text-xs text-slate-500">Leave empty to use default wave icon</p>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingHero(false)}>Cancel</Button>
            <Button onClick={() => saveHero({ ...config?.hero, logo_url: config?.logo_url })} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default LandingPage;
