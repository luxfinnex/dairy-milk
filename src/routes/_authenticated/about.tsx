import { createFileRoute } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Milk,
  Target,
  Eye,
  Phone,
  Mail,
  MessageCircle,
  Instagram,
  Beef,
  ClipboardEdit,
  UserCircle,
  ShoppingCart,
  BarChart3,
  LayoutDashboard,
  WifiOff,
  ShieldCheck,
  Calculator,
  Smartphone,
  CalendarDays,
  TrendingUp,
  Heart,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/about")({
  head: () => ({
    meta: [
      { title: "About — Dairy Milk Management System" },
      { name: "description", content: "About the Dairy Milk Management System and its developer, Finley Mose." },
    ],
  }),
  component: AboutPage,
});

const features = [
  { icon: Beef, label: "Cow Management" },
  { icon: ClipboardEdit, label: "Milk Production Records" },
  { icon: UserCircle, label: "Customer Management" },
  { icon: ShoppingCart, label: "Milk Sales Tracking" },
  { icon: CalendarDays, label: "Daily, Weekly & Monthly Reports" },
  { icon: TrendingUp, label: "Production Analytics" },
  { icon: LayoutDashboard, label: "Dashboard" },
  { icon: WifiOff, label: "Offline Data Entry" },
  { icon: ShieldCheck, label: "Secure User Accounts" },
  { icon: Calculator, label: "Automatic Calculations" },
  { icon: Smartphone, label: "Mobile Friendly Design" },
  { icon: BarChart3, label: "Insightful Reports" },
];

const skills = [
  "Full Stack Web Development",
  "UI/UX Design",
  "Database Design",
  "Laravel",
  "PHP",
  "JavaScript",
  "HTML5",
  "CSS3",
  "MySQL",
  "REST API Development",
  "AI Application Development",
  "Prompt Engineering",
  "Mobile-Friendly Application Design",
  "Dashboard Development",
  "Data Analytics",
  "Farm Management Systems",
  "Business System Development",
  "Digital Entrepreneurship",
  "Graphic Design",
  "Content Creation",
  "Brand Development",
];

const contacts = [
  { icon: Phone, label: "Phone", value: "+254748642352", href: "tel:+254748642352" },
  { icon: Mail, label: "Email", value: "finleymose591@gmail.com", href: "mailto:finleymose591@gmail.com" },
  { icon: MessageCircle, label: "WhatsApp", value: "Chat on WhatsApp", href: "https://wa.me/254754415755" },
  { icon: Instagram, label: "Instagram", value: "@lux_finnex", href: "https://instagram.com/lux_finnex" },
];

function AboutPage() {
  return (
    <div className="max-w-6xl mx-auto space-y-10 pb-12 animate-in fade-in duration-500">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-[image:var(--gradient-primary)] px-6 py-14 md:px-12 md:py-20 text-primary-foreground shadow-[var(--shadow-elegant)]">
        <div className="relative z-10 flex flex-col items-center text-center gap-5">
          <div className="h-20 w-20 rounded-2xl bg-white/15 backdrop-blur flex items-center justify-center ring-1 ring-white/30">
            <Milk className="h-10 w-10" />
          </div>
          <h1 className="text-3xl md:text-5xl font-bold tracking-tight">Dairy Milk Management System</h1>
          <p className="max-w-2xl text-sm md:text-base text-primary-foreground/90 leading-relaxed">
            A modern farm management application designed to help dairy farmers efficiently manage
            milk production, sales, customers, and farm records — with accurate record keeping,
            insightful reports, and an intuitive dashboard.
          </p>
        </div>
        <div aria-hidden className="absolute -top-24 -right-24 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
        <div aria-hidden className="absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-black/10 blur-3xl" />
      </section>

      {/* Mission & Vision */}
      <section className="grid gap-4 md:grid-cols-2">
        <Card className="p-6 transition-all hover:shadow-lg hover:-translate-y-0.5">
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Target className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-semibold">Our Mission</h2>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                To empower dairy farmers with simple, reliable, and smart digital tools that improve
                productivity, increase profitability, and simplify record management.
              </p>
            </div>
          </div>
        </Card>
        <Card className="p-6 transition-all hover:shadow-lg hover:-translate-y-0.5">
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Eye className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-semibold">Our Vision</h2>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                To become one of the leading digital dairy management solutions that helps farmers
                make data-driven decisions while reducing paperwork.
              </p>
            </div>
          </div>
        </Card>
      </section>

      {/* Features */}
      <section className="space-y-4">
        <div className="text-center space-y-1">
          <h2 className="text-2xl md:text-3xl font-bold">Core Features</h2>
          <p className="text-sm text-muted-foreground">Everything you need to run your dairy farm.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <Card key={f.label} className="p-4 flex items-center gap-3 transition-all hover:shadow-md hover:border-primary">
                <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <Icon className="h-5 w-5" />
                </div>
                <span className="text-sm font-medium">{f.label}</span>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Developer */}
      <section className="space-y-4">
        <div className="text-center space-y-1">
          <h2 className="text-2xl md:text-3xl font-bold">Meet the Developer</h2>
          <p className="text-sm text-muted-foreground">The person behind the system.</p>
        </div>
        <Card className="p-6 md:p-8">
          <div className="flex flex-col md:flex-row gap-6 md:gap-8 items-center md:items-start">
            <div
              aria-hidden
              className="h-28 w-28 md:h-32 md:w-32 rounded-full bg-[image:var(--gradient-primary)] text-primary-foreground flex items-center justify-center text-4xl font-bold shrink-0 shadow-[var(--shadow-elegant)]"
            >
              FM
            </div>
            <div className="flex-1 min-w-0 text-center md:text-left">
              <h3 className="text-2xl font-bold">Finley Mose</h3>
              <p className="text-sm text-primary font-medium mt-1">Software Developer · Digital Creator · Entrepreneur</p>
              <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
                Finley Mose is a passionate software developer, digital creator, entrepreneur, and
                technology enthusiast from Kenya. He specializes in building modern digital solutions
                that solve real-world problems for businesses and farmers. His focus is on creating
                clean, user-friendly, and practical applications that improve efficiency and productivity.
              </p>
            </div>
          </div>

          <div className="mt-6 pt-6 border-t">
            <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Skills</h4>
            <div className="flex flex-wrap gap-2">
              {skills.map((s) => (
                <span
                  key={s}
                  className="inline-flex items-center rounded-full bg-secondary text-secondary-foreground px-3 py-1 text-xs font-medium transition-colors hover:bg-primary hover:text-primary-foreground"
                >
                  {s}
                </span>
              ))}
            </div>
          </div>
        </Card>
      </section>

      {/* Contact */}
      <section className="space-y-4">
        <div className="text-center space-y-1">
          <h2 className="text-2xl md:text-3xl font-bold">Get in Touch</h2>
          <p className="text-sm text-muted-foreground">Reach out through any of these channels.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {contacts.map((c) => {
            const Icon = c.icon;
            const external = c.href.startsWith("http");
            return (
              <a
                key={c.label}
                href={c.href}
                {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className="group"
              >
                <Card className="p-4 flex items-center gap-4 transition-all hover:shadow-lg hover:-translate-y-0.5 hover:border-primary">
                  <div className="h-12 w-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                    <Icon className="h-6 w-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs text-muted-foreground uppercase tracking-wider">{c.label}</div>
                    <div className="text-sm font-semibold truncate">{c.value}</div>
                  </div>
                </Card>
              </a>
            );
          })}
        </div>

        <div className="flex flex-wrap justify-center gap-2 pt-2">
          <Button asChild variant="default" size="sm">
            <a href="tel:+254748642352"><Phone className="h-4 w-4 mr-2" />Call</a>
          </Button>
          <Button asChild variant="secondary" size="sm">
            <a href="mailto:finleymose591@gmail.com"><Mail className="h-4 w-4 mr-2" />Email</a>
          </Button>
          <Button asChild variant="secondary" size="sm">
            <a href="https://wa.me/254754415755" target="_blank" rel="noopener noreferrer">
              <MessageCircle className="h-4 w-4 mr-2" />WhatsApp
            </a>
          </Button>
          <Button asChild variant="secondary" size="sm">
            <a href="https://instagram.com/lux_finnex" target="_blank" rel="noopener noreferrer">
              <Instagram className="h-4 w-4 mr-2" />Instagram
            </a>
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="pt-8 border-t text-center space-y-1">
        <p className="text-sm text-muted-foreground">© 2026 Dairy Milk Management System</p>
        <p className="text-sm text-muted-foreground inline-flex items-center gap-1 justify-center">
          Developed with <Heart className="h-4 w-4 text-destructive fill-destructive" /> by{" "}
          <span className="font-semibold text-foreground">Finley Mose</span>
        </p>
        <p className="text-xs text-muted-foreground">All Rights Reserved.</p>
      </footer>
    </div>
  );
}
