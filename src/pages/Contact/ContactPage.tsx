import { CheckCircle2, Mail, Phone, Send } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { BRAND, CONTACT_INFO } from '../../config/constants';

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !subject.trim() || !message.trim()) {
      setError('Please complete all required fields.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    setError('');
    setSubmitted(true);
    setName('');
    setEmail('');
    setSubject('');
    setMessage('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
      <Card className="lg:col-span-2">
        <CardHeader
          title="Project & Team Contact"
          subtitle={`${BRAND.name} • ${BRAND.footerText}`}
          action={<Badge tone="info">SilverEagles</Badge>}
        />
        <div className="space-y-4 text-xs">
          <p className="ag-text-muted leading-relaxed">
            Reach out to the SilverEagles engineering team for technical demonstrations, hardware integration support, or industrial monitoring deployment inquiries.
          </p>

          <div className="space-y-2">
            <p className="font-semibold uppercase tracking-wider text-[11px] ag-text-muted">Project Emails</p>
            {CONTACT_INFO.emails.map((addr) => (
              <a
                key={addr}
                href={`mailto:${addr}`}
                className="ag-card-subtle rounded-lg px-3 py-2.5 flex items-center gap-2.5 hover:border-cyan-400/50 transition"
              >
                <Mail className="w-4 h-4 text-cyan-400 shrink-0" />
                <span className="truncate">{addr}</span>
              </a>
            ))}
          </div>

          <div className="space-y-2">
            <p className="font-semibold uppercase tracking-wider text-[11px] ag-text-muted">Project Phones</p>
            {CONTACT_INFO.phones.map((num) => (
              <a
                key={num}
                href={`tel:${num.replace(/\s+/g, '')}`}
                className="ag-card-subtle rounded-lg px-3 py-2.5 flex items-center gap-2.5 hover:border-cyan-400/50 transition"
              >
                <Phone className="w-4 h-4 text-teal-400 shrink-0" />
                <span>{num}</span>
              </a>
            ))}
          </div>
        </div>
      </Card>

      <Card className="lg:col-span-3">
        <CardHeader
          title="Send Inquiry"
          subtitle="Validated local form preview (Phase 5 email backend required for live delivery)"
        />
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="ag-text-muted block">Full Name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full rounded-lg border ag-border bg-transparent px-3 py-2"
              />
            </label>
            <label className="space-y-1 block">
              <span className="ag-text-muted block">Email Address</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border ag-border bg-transparent px-3 py-2"
              />
            </label>
          </div>
          <label className="space-y-1 block">
            <span className="ag-text-muted block">Subject</span>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Groundwater monitoring inquiry"
              className="w-full rounded-lg border ag-border bg-transparent px-3 py-2"
            />
          </label>
          <label className="space-y-1 block">
            <span className="ag-text-muted block">Message</span>
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Describe your facility, borewell count, or question..."
              className="w-full rounded-lg border ag-border bg-transparent px-3 py-2"
            />
          </label>

          {error ? <p className="text-rose-400">{error}</p> : null}
          {submitted ? (
            <p className="inline-flex items-center gap-1.5 text-emerald-400">
              <CheckCircle2 className="w-4 h-4" /> Inquiry validated locally. Live email dispatch activates in Phase 5 after email API configuration.
            </p>
          ) : null}

          <div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" /> Submit Inquiry
            </button>
          </div>
        </form>
      </Card>
    </div>
  );
}
