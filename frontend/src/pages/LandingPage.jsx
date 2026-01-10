import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import {
  Waves,
  ChevronRight,
  ChevronLeft,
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
  Youtube,
  Menu,
  X,
  ArrowRight,
  Sparkles,
  Target,
  TrendingUp,
  FileText,
  Lock,
  Eye,
  UserCheck,
  BookOpen,
} from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

// Hero Images
const heroImages = [
  'https://images.pexels.com/photos/6011942/pexels-photo-6011942.jpeg',
  'https://images.pexels.com/photos/6011945/pexels-photo-6011945.jpeg',
  'https://images.pexels.com/photos/9044082/pexels-photo-9044082.jpeg',
];

// Programs Data
const programsData = [
  {
    id: 'holiday',
    name: 'Holiday Program',
    description: 'Intensive swimming lessons during school holidays. Perfect for beginners to build confidence and skills quickly.',
    ages: '4-16 years',
    duration: '2 weeks',
    schedule: 'Mon-Fri, 9AM-12PM',
    locations: ['Mbabane', 'Ezulwini', 'Manzini'],
    price: 'E1,500',
    focus: ['Water Safety', 'Stroke Development', 'Confidence Building'],
    color: 'from-blue-500 to-cyan-500',
    icon: Calendar,
    videoUrl: null,
    flyerUrl: null,
  },
  {
    id: 'saturday',
    name: 'Saturday Program',
    description: 'Weekly lessons every Saturday for consistent skill development. Ideal for school-going children.',
    ages: '4-18 years',
    duration: '10 weeks',
    schedule: 'Saturdays, 8AM-12PM',
    locations: ['Mbabane', 'Ezulwini', 'Manzini', 'Nhlangano'],
    price: 'E2,000',
    focus: ['Progressive Learning', 'Technique Refinement', 'Competition Prep'],
    color: 'from-teal-500 to-emerald-500',
    icon: Clock,
    videoUrl: null,
    flyerUrl: null,
  },
  {
    id: 'adult',
    name: 'Adult Learn to Swim',
    description: 'It\'s never too late to learn! Our adult program caters to beginners and those looking to improve their swimming.',
    ages: '18+ years',
    duration: '8 weeks',
    schedule: 'Flexible scheduling',
    locations: ['Mbabane', 'Ezulwini'],
    price: 'E1,800',
    focus: ['Water Confidence', 'Basic Strokes', 'Fitness Swimming'],
    color: 'from-purple-500 to-pink-500',
    icon: Users,
    videoUrl: null,
    flyerUrl: null,
  },
];

// Locations Data
const locationsData = [
  {
    name: 'Mbabane Main Pool',
    address: '123 Main Street, Mbabane',
    phone: '+268 2404 1111',
    programs: ['Holiday', 'Saturday', 'Adult'],
    ageGroups: ['4-8 years', '9-12 years', '13-18 years', 'Adults'],
    schedule: 'Mon-Sat: 8AM-6PM',
    mapUrl: 'https://maps.google.com/?q=-26.3054,31.1367',
  },
  {
    name: 'Ezulwini Valley Pool',
    address: 'Royal Swazi Resort, Ezulwini',
    phone: '+268 2416 3333',
    programs: ['Holiday', 'Saturday', 'Adult'],
    ageGroups: ['4-8 years', '9-12 years', '13-18 years', 'Adults'],
    schedule: 'Mon-Sun: 7AM-7PM',
    mapUrl: 'https://maps.google.com/?q=-26.4419,31.1833',
  },
  {
    name: 'Manzini Community Pool',
    address: '456 Central Ave, Manzini',
    phone: '+268 2505 2222',
    programs: ['Holiday', 'Saturday'],
    ageGroups: ['4-8 years', '9-12 years', '13-18 years'],
    schedule: 'Mon-Sat: 8AM-5PM',
    mapUrl: 'https://maps.google.com/?q=-26.4833,31.3667',
  },
  {
    name: 'Nhlangano Pool',
    address: 'Sports Complex, Nhlangano',
    phone: '+268 2207 4444',
    programs: ['Saturday'],
    ageGroups: ['4-8 years', '9-12 years'],
    schedule: 'Saturdays: 8AM-2PM',
    mapUrl: 'https://maps.google.com/?q=-27.1167,31.2000',
  },
];

// Testimonials Data
const testimonialsData = [
  {
    name: 'Sarah Dlamini',
    role: 'Parent',
    text: 'My daughter was terrified of water. After just 4 weeks with Eswatini Seals, she\'s now swimming confidently! The coaches are patient and professional.',
    rating: 5,
    image: 'https://images.pexels.com/photos/3763188/pexels-photo-3763188.jpeg?w=150',
  },
  {
    name: 'John Nkambule',
    role: 'Parent of 3',
    text: 'All three of my children learned to swim here. The progress tracking in the app is amazing - I can see exactly how they\'re improving each week.',
    rating: 5,
    image: 'https://images.pexels.com/photos/2379004/pexels-photo-2379004.jpeg?w=150',
  },
  {
    name: 'Grace Simelane',
    role: 'Adult Learner',
    text: 'I never thought I could learn to swim at 45. The adult program is so well-designed, and the instructors make you feel comfortable from day one.',
    rating: 5,
    image: 'https://images.pexels.com/photos/3769021/pexels-photo-3769021.jpeg?w=150',
  },
  {
    name: 'Michael Maseko',
    role: 'Parent',
    text: 'The certificate my son received after completing the program was such a proud moment. The drowning prevention skills he learned are invaluable.',
    rating: 5,
    image: 'https://images.pexels.com/photos/2340978/pexels-photo-2340978.jpeg?w=150',
  },
];

// Features Data
const featuresData = [
  {
    icon: Shield,
    title: 'Drowning Prevention',
    description: 'Our curriculum prioritizes water safety and survival skills. Every child learns essential drowning prevention techniques.',
    color: 'bg-red-100 text-red-600',
  },
  {
    icon: Award,
    title: 'Certified Instructors',
    description: 'All our coaches are professionally certified with years of experience teaching children and adults.',
    color: 'bg-amber-100 text-amber-600',
  },
  {
    icon: TrendingUp,
    title: 'Progress Tracking',
    description: 'Real-time progress updates through our app. Parents can track lessons attended, skills learned, and certificates earned.',
    color: 'bg-blue-100 text-blue-600',
  },
  {
    icon: FileText,
    title: 'Official Certificates',
    description: 'Receive admin-approved certificates upon program completion. Verifiable and professionally designed.',
    color: 'bg-green-100 text-green-600',
  },
  {
    icon: Users,
    title: 'Small Class Sizes',
    description: 'Maximum 6 students per instructor ensures personalized attention and faster learning.',
    color: 'bg-purple-100 text-purple-600',
  },
  {
    icon: Heart,
    title: 'Safety-First Approach',
    description: 'Lifeguards on duty, safety equipment available, and strict protocols followed at all times.',
    color: 'bg-pink-100 text-pink-600',
  },
];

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
  const [currentHeroImage, setCurrentHeroImage] = useState(0);
  const [currentTestimonial, setCurrentTestimonial] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedProgram, setSelectedProgram] = useState(null);
  const [contactForm, setContactForm] = useState({ name: '', email: '', message: '' });
  const [locationFilter, setLocationFilter] = useState('all');
  const [ageFilter, setAgeFilter] = useState('all');
  
  // Refs for smooth scrolling
  const heroRef = useRef(null);
  const programsRef = useRef(null);
  const featuresRef = useRef(null);
  const appRef = useRef(null);
  const galleryRef = useRef(null);
  const testimonialsRef = useRef(null);
  const locationsRef = useRef(null);
  const contactRef = useRef(null);

  // Auto-rotate hero images
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentHeroImage((prev) => (prev + 1) % heroImages.length);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  // Auto-rotate testimonials
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTestimonial((prev) => (prev + 1) % testimonialsData.length);
    }, 6000);
    return () => clearInterval(interval);
  }, []);

  const scrollToSection = (ref) => {
    ref.current?.scrollIntoView({ behavior: 'smooth' });
    setMobileMenuOpen(false);
  };

  const openWhatsApp = () => {
    window.open('https://wa.me/26876817515?text=Hi! I\'m interested in swimming lessons at Eswatini Seals Swim Academy.', '_blank');
  };

  const filteredPrograms = programsData.filter(program => {
    if (locationFilter !== 'all' && !program.locations.includes(locationFilter)) return false;
    return true;
  });

  return (
    <div className="min-h-screen bg-white">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-md shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <div className="flex items-center gap-3 cursor-pointer" onClick={() => scrollToSection(heroRef)}>
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-primary-600 flex items-center justify-center">
                <Waves className="w-6 h-6 text-white" />
              </div>
              <div className="hidden sm:block">
                <h1 className="font-heading font-bold text-primary text-lg leading-tight">Eswatini Seals</h1>
                <p className="text-xs text-slate-500">Swim Academy</p>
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
              <Button variant="outline" onClick={() => navigate('/login')} className="border-primary text-primary hover:bg-primary hover:text-white">
                Sign In
              </Button>
              <Button onClick={openWhatsApp} className="bg-green-500 hover:bg-green-600 text-white">
                <MessageCircle className="w-4 h-4 mr-2" />
                WhatsApp
              </Button>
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
                <Button variant="outline" onClick={() => navigate('/login')} className="flex-1">Sign In</Button>
                <Button onClick={openWhatsApp} className="flex-1 bg-green-500 hover:bg-green-600">WhatsApp</Button>
              </div>
            </div>
          </div>
        )}
      </nav>

      {/* Hero Section */}
      <section ref={heroRef} className="relative min-h-screen flex items-center pt-16">
        {/* Background Images with Animation */}
        <div className="absolute inset-0 overflow-hidden">
          {heroImages.map((img, idx) => (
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
              Eswatini&apos;s Premier Swim Academy
            </Badge>
            
            <h1 className="font-heading text-4xl sm:text-5xl lg:text-6xl font-bold text-white mb-6 leading-tight">
              Drowning Prevention &<br />
              <span className="text-secondary">Water Safety</span>
            </h1>
            
            <p className="text-lg sm:text-xl text-white/80 mb-8 leading-relaxed">
              Developing confident swimmers through professional instruction. Join thousands of families 
              who trust Eswatini Seals for quality swimming education and drowning prevention.
            </p>

            <div className="flex flex-col sm:flex-row gap-4">
              <Button 
                size="lg" 
                onClick={() => navigate('/login')}
                className="bg-secondary hover:bg-secondary-600 text-primary-900 font-semibold text-lg px-8 py-6 rounded-xl shadow-lg hover:shadow-xl transition-all"
              >
                Enroll Now
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
              <Button 
                size="lg" 
                variant="outline"
                onClick={openWhatsApp}
                className="border-2 border-white text-white hover:bg-white hover:text-primary-900 font-semibold text-lg px-8 py-6 rounded-xl"
              >
                <Phone className="w-5 h-5 mr-2" />
                Contact Us
              </Button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-6 mt-12 pt-8 border-t border-white/20">
              <div>
                <p className="text-3xl sm:text-4xl font-bold text-secondary">500+</p>
                <p className="text-white/70 text-sm">Students Trained</p>
              </div>
              <div>
                <p className="text-3xl sm:text-4xl font-bold text-secondary">15+</p>
                <p className="text-white/70 text-sm">Partner Schools</p>
              </div>
              <div>
                <p className="text-3xl sm:text-4xl font-bold text-secondary">4</p>
                <p className="text-white/70 text-sm">Locations</p>
              </div>
            </div>
          </div>
        </div>

        {/* Hero Image Indicators */}
        <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 flex gap-2">
          {heroImages.map((_, idx) => (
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
              <Card key={program.id} className="group overflow-hidden hover:shadow-xl transition-all duration-300 border-0">
                <div className={`h-3 bg-gradient-to-r ${program.color}`} />
                <CardContent className="p-6">
                  <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${program.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                    <program.icon className="w-7 h-7 text-white" />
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
                      {program.locations.join(', ')}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 mb-4">
                    {program.focus.map((f, i) => (
                      <Badge key={i} variant="secondary" className="text-xs">{f}</Badge>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t">
                    <span className="text-2xl font-bold text-primary">{program.price}</span>
                    <Button onClick={() => navigate('/login')} size="sm">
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
            {featuresData.map((feature, idx) => (
              <div key={idx} className="group p-6 rounded-2xl bg-slate-50 hover:bg-white hover:shadow-xl transition-all duration-300">
                <div className={`w-14 h-14 rounded-2xl ${feature.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                  <feature.icon className="w-7 h-7" />
                </div>
                <h3 className="font-heading text-lg font-bold text-slate-900 mb-2">{feature.title}</h3>
                <p className="text-slate-600 text-sm">{feature.description}</p>
              </div>
            ))}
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

              {/* Role Access Cards */}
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
                  onClick={() => navigate('/login')}
                  className="bg-white text-primary hover:bg-white/90"
                >
                  Access App
                  <ExternalLink className="w-4 h-4 ml-2" />
                </Button>
                <Button 
                  size="lg" 
                  variant="outline"
                  onClick={() => navigate('/register')}
                  className="border-white text-white hover:bg-white/20"
                >
                  Register as Parent
                </Button>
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
                    <Award className="w-10 h-10 text-primary" />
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
                <div className="pt-4">
                  <p className="text-xs text-slate-400 italic">Digital signature placeholder</p>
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
          </div>

          {/* Testimonial Carousel */}
          <div className="relative max-w-4xl mx-auto">
            <div className="overflow-hidden">
              {testimonialsData.map((testimonial, idx) => (
                <div
                  key={idx}
                  className={`transition-all duration-500 ${idx === currentTestimonial ? 'opacity-100' : 'opacity-0 absolute inset-0'}`}
                >
                  <Card className="bg-slate-50 border-0">
                    <CardContent className="p-8 text-center">
                      <div className="flex justify-center mb-4">
                        {[...Array(testimonial.rating)].map((_, i) => (
                          <Star key={i} className="w-5 h-5 text-amber-400 fill-amber-400" />
                        ))}
                      </div>
                      <p className="text-lg text-slate-700 mb-6 italic">&ldquo;{testimonial.text}&rdquo;</p>
                      <div className="flex items-center justify-center gap-4">
                        <img 
                          src={testimonial.image} 
                          alt={testimonial.name}
                          className="w-14 h-14 rounded-full object-cover"
                        />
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

            {/* Carousel Controls */}
            <div className="flex justify-center gap-2 mt-6">
              {testimonialsData.map((_, idx) => (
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
            {locationsData.map((location, idx) => (
              <Card key={idx} className="hover:shadow-xl transition-all duration-300 border-0 overflow-hidden">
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
                      {location.programs.map((prog, i) => (
                        <Badge key={i} variant="secondary" className="text-xs">{prog}</Badge>
                      ))}
                    </div>
                  </div>

                  <div className="mb-4">
                    <p className="text-xs font-medium text-slate-500 mb-2">Age Groups:</p>
                    <div className="flex flex-wrap gap-1">
                      {location.ageGroups.map((age, i) => (
                        <Badge key={i} variant="outline" className="text-xs">{age}</Badge>
                      ))}
                    </div>
                  </div>

                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="w-full"
                    onClick={() => window.open(location.mapUrl, '_blank')}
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
            {/* Contact Info */}
            <div>
              <Badge className="mb-4 bg-green-100 text-green-700">Get in Touch</Badge>
              <h2 className="font-heading text-3xl sm:text-4xl font-bold text-slate-900 mb-6">
                Contact Us
              </h2>
              <p className="text-slate-600 mb-8">
                Ready to start your swimming journey? Contact us today to enroll or learn more about our programs.
              </p>

              <div className="space-y-6">
                <a 
                  href="https://wa.me/26876817515"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-4 p-4 rounded-xl bg-green-50 hover:bg-green-100 transition-colors group"
                >
                  <div className="w-12 h-12 rounded-xl bg-green-500 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <MessageCircle className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">WhatsApp</p>
                    <p className="text-green-600">+268 7681 7515</p>
                  </div>
                </a>

                <a 
                  href="tel:+26876817515"
                  className="flex items-center gap-4 p-4 rounded-xl bg-blue-50 hover:bg-blue-100 transition-colors group"
                >
                  <div className="w-12 h-12 rounded-xl bg-blue-500 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Phone className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">Phone</p>
                    <p className="text-blue-600">+268 7681 7515</p>
                  </div>
                </a>

                <a 
                  href="mailto:info@eswatiniseals.com"
                  className="flex items-center gap-4 p-4 rounded-xl bg-purple-50 hover:bg-purple-100 transition-colors group"
                >
                  <div className="w-12 h-12 rounded-xl bg-purple-500 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Mail className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">Email</p>
                    <p className="text-purple-600">info@eswatiniseals.com</p>
                  </div>
                </a>
              </div>

              {/* Social Links */}
              <div className="mt-8">
                <p className="font-semibold text-slate-900 mb-4">Follow Us</p>
                <div className="flex gap-4">
                  <a href="https://facebook.com" target="_blank" rel="noopener noreferrer" className="w-12 h-12 rounded-xl bg-slate-100 hover:bg-blue-100 flex items-center justify-center transition-colors">
                    <Facebook className="w-5 h-5 text-slate-600 hover:text-blue-600" />
                  </a>
                  <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" className="w-12 h-12 rounded-xl bg-slate-100 hover:bg-pink-100 flex items-center justify-center transition-colors">
                    <Instagram className="w-5 h-5 text-slate-600 hover:text-pink-600" />
                  </a>
                  <a href="https://tiktok.com" target="_blank" rel="noopener noreferrer" className="w-12 h-12 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-colors">
                    <svg className="w-5 h-5 text-slate-600" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"/>
                    </svg>
                  </a>
                </div>
              </div>
            </div>

            {/* Contact Form */}
            <Card className="border-0 shadow-xl">
              <CardContent className="p-8">
                <h3 className="font-heading text-xl font-bold text-slate-900 mb-6">Send us a Message</h3>
                <form className="space-y-4">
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
                  <Button className="w-full" size="lg" onClick={openWhatsApp}>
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
            {/* Brand */}
            <div className="col-span-1 md:col-span-2">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
                  <Waves className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h4 className="font-heading font-bold text-lg">Eswatini Seals</h4>
                  <p className="text-xs text-slate-400">Swim Academy</p>
                </div>
              </div>
              <p className="text-slate-400 text-sm max-w-md">
                Developing confident swimmers through professional instruction. 
                Drowning prevention and water safety for all ages.
              </p>
            </div>

            {/* Quick Links */}
            <div>
              <h5 className="font-semibold mb-4">Quick Links</h5>
              <ul className="space-y-2 text-sm text-slate-400">
                <li><button onClick={() => scrollToSection(programsRef)} className="hover:text-white transition-colors">Programs</button></li>
                <li><button onClick={() => scrollToSection(locationsRef)} className="hover:text-white transition-colors">Locations</button></li>
                <li><button onClick={() => scrollToSection(contactRef)} className="hover:text-white transition-colors">Contact</button></li>
                <li><button onClick={() => navigate('/login')} className="hover:text-white transition-colors">Sign In</button></li>
              </ul>
            </div>

            {/* Contact */}
            <div>
              <h5 className="font-semibold mb-4">Contact</h5>
              <ul className="space-y-2 text-sm text-slate-400">
                <li className="flex items-center gap-2">
                  <Phone className="w-4 h-4" />
                  +268 7681 7515
                </li>
                <li className="flex items-center gap-2">
                  <Mail className="w-4 h-4" />
                  info@eswatiniseals.com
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
              © {new Date().getFullYear()} Eswatini Seals Swim Academy. All rights reserved.
            </p>
            <div className="flex gap-4">
              <a href="https://facebook.com" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-white transition-colors">
                <Facebook className="w-5 h-5" />
              </a>
              <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-white transition-colors">
                <Instagram className="w-5 h-5" />
              </a>
              <a href="https://tiktok.com" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-white transition-colors">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"/>
                </svg>
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
