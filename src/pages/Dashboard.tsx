import { useEffect, useState } from 'react';
import type { Mitarbeiter, Schichtvorlagen, Verfuegbarkeit, Schichtzuweisungen } from '@/types/app';
import { LivingAppsService, extractRecordId, createRecordUrl } from '@/services/livingAppsService';
import { APP_IDS } from '@/types/app';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Users, Calendar, Clock, AlertCircle, CheckCircle, PlusCircle, CalendarCheck } from 'lucide-react';
import { format, startOfWeek, endOfWeek, addDays, parseISO, isWithinInterval } from 'date-fns';
import { de } from 'date-fns/locale';

interface DashboardData {
  mitarbeiter: Mitarbeiter[];
  schichtvorlagen: Schichtvorlagen[];
  verfuegbarkeit: Verfuegbarkeit[];
  schichtzuweisungen: Schichtzuweisungen[];
}

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Form state für neue Schichtzuweisung
  const [formData, setFormData] = useState({
    mitarbeiter: '',
    schichtvorlage: '',
    datum: format(new Date(), 'yyyy-MM-dd'),
    tatsaechliche_startzeit: '',
    tatsaechliche_endzeit: '',
    notizen: ''
  });

  // Daten laden
  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      setLoading(true);
      const [mitarbeiter, schichtvorlagen, verfuegbarkeit, schichtzuweisungen] = await Promise.all([
        LivingAppsService.getMitarbeiter(),
        LivingAppsService.getSchichtvorlagen(),
        LivingAppsService.getVerfuegbarkeit(),
        LivingAppsService.getSchichtzuweisungen(),
      ]);

      setData({
        mitarbeiter,
        schichtvorlagen,
        verfuegbarkeit,
        schichtzuweisungen,
      });
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fehler beim Laden der Daten');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!formData.mitarbeiter || !formData.schichtvorlage || !formData.datum) {
      alert('Bitte füllen Sie alle Pflichtfelder aus');
      return;
    }

    try {
      setSubmitting(true);

      // Erstelle vollständige URLs für applookup-Felder
      const fields: Schichtzuweisungen['fields'] = {
        mitarbeiter: createRecordUrl(APP_IDS.MITARBEITER, formData.mitarbeiter),
        schichtvorlage: createRecordUrl(APP_IDS.SCHICHTVORLAGEN, formData.schichtvorlage),
        datum: formData.datum, // date/date Format: YYYY-MM-DD
      };

      // Optionale Felder
      if (formData.tatsaechliche_startzeit) fields.tatsaechliche_startzeit = formData.tatsaechliche_startzeit;
      if (formData.tatsaechliche_endzeit) fields.tatsaechliche_endzeit = formData.tatsaechliche_endzeit;
      if (formData.notizen) fields.notizen = formData.notizen;

      await LivingAppsService.createSchichtzuweisungenEntry(fields);

      // Dialog schließen und Daten neu laden
      setDialogOpen(false);
      setFormData({
        mitarbeiter: '',
        schichtvorlage: '',
        datum: format(new Date(), 'yyyy-MM-dd'),
        tatsaechliche_startzeit: '',
        tatsaechliche_endzeit: '',
        notizen: ''
      });
      await loadData();
    } catch (err) {
      alert(`Fehler beim Erstellen: ${err instanceof Error ? err.message : 'Unbekannter Fehler'}`);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto mb-4"></div>
          <p className="text-gray-600">Lade Schichtplaner-Daten...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-red-600">
              <AlertCircle className="h-5 w-5" />
              Fehler
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-700 mb-4">{error}</p>
            <Button onClick={loadData}>Erneut versuchen</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!data) return null;

  // === BUSINESS LOGIC & KPI BERECHNUNGEN ===

  const today = new Date();
  const startOfThisWeek = startOfWeek(today, { locale: de, weekStartsOn: 1 });
  const endOfThisWeek = endOfWeek(today, { locale: de, weekStartsOn: 1 });

  // KPI 1: Anzahl aktiver Mitarbeiter
  const aktiveMitarbeiter = data.mitarbeiter.length;

  // KPI 2: Schichtzuweisungen diese Woche
  const schichtenDieseWoche = data.schichtzuweisungen.filter(s => {
    if (!s.fields.datum) return false;
    try {
      const datum = parseISO(s.fields.datum);
      return isWithinInterval(datum, { start: startOfThisWeek, end: endOfThisWeek });
    } catch {
      return false;
    }
  });

  // KPI 3: Verfügbarkeiten heute
  const verfuegbarkeitenHeute = data.verfuegbarkeit.filter(v => {
    if (!v.fields.datum) return false;
    return v.fields.datum === format(today, 'yyyy-MM-dd');
  });

  // Verfügbarkeitsstatus aufschlüsseln
  const verfuegbar = verfuegbarkeitenHeute.filter(v => v.fields.verfuegbarkeitsstatus === 'verfuegbar').length;
  const nichtVerfuegbar = verfuegbarkeitenHeute.filter(v => v.fields.verfuegbarkeitsstatus === 'nicht_verfuegbar').length;
  const eingeschraenkt = verfuegbarkeitenHeute.filter(v => v.fields.verfuegbarkeitsstatus === 'eingeschraenkt_verfuegbar').length;

  // KPI 4: Anzahl definierter Schichtvorlagen
  const schichtvorlagenCount = data.schichtvorlagen.length;

  // === NÄCHSTE SCHICHTEN (7 Tage) ===
  const naechsteSchichten = data.schichtzuweisungen
    .filter(s => {
      if (!s.fields.datum) return false;
      try {
        const datum = parseISO(s.fields.datum);
        const in7Days = addDays(today, 7);
        return datum >= today && datum <= in7Days;
      } catch {
        return false;
      }
    })
    .sort((a, b) => {
      if (!a.fields.datum || !b.fields.datum) return 0;
      return a.fields.datum.localeCompare(b.fields.datum);
    })
    .slice(0, 5); // Top 5

  // Hilfsfunktion: Finde Mitarbeiter-Name
  const getMitarbeiterName = (url: string | undefined): string => {
    if (!url) return 'Unbekannt';
    const id = extractRecordId(url);
    if (!id) return 'Unbekannt';
    const mitarbeiter = data.mitarbeiter.find(m => m.record_id === id);
    if (!mitarbeiter) return 'Unbekannt';
    return `${mitarbeiter.fields.vorname || ''} ${mitarbeiter.fields.nachname || ''}`.trim() || 'Unbekannt';
  };

  // Hilfsfunktion: Finde Schichtvorlagen-Name
  const getSchichtvorlageName = (url: string | undefined): string => {
    if (!url) return 'Unbekannt';
    const id = extractRecordId(url);
    if (!id) return 'Unbekannt';
    const vorlage = data.schichtvorlagen.find(v => v.record_id === id);
    return vorlage?.fields.schichtname || 'Unbekannt';
  };

  // Hilfsfunktion: Finde Schichtvorlage
  const getSchichtvorlage = (url: string | undefined): Schichtvorlagen | null => {
    if (!url) return null;
    const id = extractRecordId(url);
    if (!id) return null;
    return data.schichtvorlagen.find(v => v.record_id === id) || null;
  };

  // === MITARBEITER MIT SCHICHTANZAHL ===
  const mitarbeiterMitSchichten = data.mitarbeiter.map(m => {
    const schichtenCount = data.schichtzuweisungen.filter(s => {
      const mitarbeiterId = extractRecordId(s.fields.mitarbeiter);
      return mitarbeiterId === m.record_id;
    }).length;

    return {
      mitarbeiter: m,
      schichtenCount
    };
  }).sort((a, b) => b.schichtenCount - a.schichtenCount).slice(0, 5);

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Schichtplaner Dashboard</h1>
            <p className="text-gray-600 mt-1">Überblick über Mitarbeiter, Schichten und Verfügbarkeiten</p>
          </div>

          {/* Hauptaktion: Neue Schichtzuweisung */}
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button size="lg" className="gap-2">
                <PlusCircle className="h-5 w-5" />
                Neue Schichtzuweisung
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Neue Schichtzuweisung erstellen</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="mitarbeiter">Mitarbeiter *</Label>
                  <Select value={formData.mitarbeiter} onValueChange={(v) => setFormData({...formData, mitarbeiter: v})}>
                    <SelectTrigger id="mitarbeiter">
                      <SelectValue placeholder="Mitarbeiter auswählen" />
                    </SelectTrigger>
                    <SelectContent>
                      {data.mitarbeiter.map(m => (
                        <SelectItem key={m.record_id} value={m.record_id}>
                          {m.fields.vorname} {m.fields.nachname}
                          {m.fields.mitarbeiternummer && ` (${m.fields.mitarbeiternummer})`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="schichtvorlage">Schichtvorlage *</Label>
                  <Select value={formData.schichtvorlage} onValueChange={(v) => setFormData({...formData, schichtvorlage: v})}>
                    <SelectTrigger id="schichtvorlage">
                      <SelectValue placeholder="Schichtvorlage auswählen" />
                    </SelectTrigger>
                    <SelectContent>
                      {data.schichtvorlagen.map(s => (
                        <SelectItem key={s.record_id} value={s.record_id}>
                          {s.fields.schichtname}
                          {s.fields.startzeit && s.fields.endzeit && ` (${s.fields.startzeit} - ${s.fields.endzeit})`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="datum">Datum *</Label>
                  <Input
                    id="datum"
                    type="date"
                    value={formData.datum}
                    onChange={(e) => setFormData({...formData, datum: e.target.value})}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="tatsaechliche_startzeit">Tatsächliche Startzeit (optional)</Label>
                  <Input
                    id="tatsaechliche_startzeit"
                    type="text"
                    placeholder="z.B. 08:00"
                    value={formData.tatsaechliche_startzeit}
                    onChange={(e) => setFormData({...formData, tatsaechliche_startzeit: e.target.value})}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="tatsaechliche_endzeit">Tatsächliche Endzeit (optional)</Label>
                  <Input
                    id="tatsaechliche_endzeit"
                    type="text"
                    placeholder="z.B. 16:00"
                    value={formData.tatsaechliche_endzeit}
                    onChange={(e) => setFormData({...formData, tatsaechliche_endzeit: e.target.value})}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="notizen">Notizen (optional)</Label>
                  <Textarea
                    id="notizen"
                    placeholder="Zusätzliche Informationen..."
                    value={formData.notizen}
                    onChange={(e) => setFormData({...formData, notizen: e.target.value})}
                    rows={3}
                  />
                </div>

                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} disabled={submitting}>
                    Abbrechen
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? 'Erstelle...' : 'Erstellen'}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Aktive Mitarbeiter</CardTitle>
              <Users className="h-5 w-5 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-gray-900">{aktiveMitarbeiter}</div>
              <p className="text-xs text-gray-500 mt-1">Gesamt im System</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Schichten diese Woche</CardTitle>
              <CalendarCheck className="h-5 w-5 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-gray-900">{schichtenDieseWoche.length}</div>
              <p className="text-xs text-gray-500 mt-1">
                {format(startOfThisWeek, 'dd.MM.')} - {format(endOfThisWeek, 'dd.MM.yyyy')}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Verfügbarkeit heute</CardTitle>
              <Calendar className="h-5 w-5 text-purple-600" />
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold text-green-600">{verfuegbar}</span>
                <span className="text-lg text-gray-400">/</span>
                <span className="text-lg text-gray-600">{verfuegbarkeitenHeute.length}</span>
              </div>
              <div className="flex gap-2 mt-2">
                <Badge variant="secondary" className="text-xs">
                  {nichtVerfuegbar} nicht verf.
                </Badge>
                <Badge variant="secondary" className="text-xs">
                  {eingeschraenkt} eingeschr.
                </Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Schichtvorlagen</CardTitle>
              <Clock className="h-5 w-5 text-orange-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-gray-900">{schichtvorlagenCount}</div>
              <p className="text-xs text-gray-500 mt-1">Definierte Templates</p>
            </CardContent>
          </Card>
        </div>

        {/* Zwei-Spalten-Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Nächste Schichten */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarCheck className="h-5 w-5 text-green-600" />
                Nächste Schichten (7 Tage)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {naechsteSchichten.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <Calendar className="h-12 w-12 mx-auto mb-3 opacity-30" />
                  <p>Keine Schichten in den nächsten 7 Tagen geplant</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {naechsteSchichten.map((schicht) => {
                    const vorlage = getSchichtvorlage(schicht.fields.schichtvorlage);
                    return (
                      <div key={schicht.record_id} className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                        <div className="flex-shrink-0">
                          <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                            <Calendar className="h-6 w-6 text-blue-600" />
                          </div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-gray-900 truncate">
                              {getMitarbeiterName(schicht.fields.mitarbeiter)}
                            </p>
                            <Badge variant="outline" className="text-xs">
                              {getSchichtvorlageName(schicht.fields.schichtvorlage)}
                            </Badge>
                          </div>
                          <p className="text-sm text-gray-600 mt-1">
                            {schicht.fields.datum && format(parseISO(schicht.fields.datum), 'EEEE, dd. MMMM yyyy', { locale: de })}
                          </p>
                          {vorlage && (vorlage.fields.startzeit || vorlage.fields.endzeit) && (
                            <p className="text-xs text-gray-500 mt-1 flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {vorlage.fields.startzeit} - {vorlage.fields.endzeit}
                            </p>
                          )}
                          {schicht.fields.notizen && (
                            <p className="text-xs text-gray-500 mt-1 italic">"{schicht.fields.notizen}"</p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Top Mitarbeiter nach Schichtanzahl */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5 text-blue-600" />
                Top Mitarbeiter nach Schichten
              </CardTitle>
            </CardHeader>
            <CardContent>
              {mitarbeiterMitSchichten.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <Users className="h-12 w-12 mx-auto mb-3 opacity-30" />
                  <p>Keine Mitarbeiter mit Schichten gefunden</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {mitarbeiterMitSchichten.map((item, index) => (
                    <div key={item.mitarbeiter.record_id} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                      <div className="flex-shrink-0 w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold">
                        {index + 1}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-gray-900 truncate">
                          {item.mitarbeiter.fields.vorname} {item.mitarbeiter.fields.nachname}
                        </p>
                        {item.mitarbeiter.fields.mitarbeiternummer && (
                          <p className="text-xs text-gray-500">Nr. {item.mitarbeiter.fields.mitarbeiternummer}</p>
                        )}
                        {item.mitarbeiter.fields.email && (
                          <p className="text-xs text-gray-500 truncate">{item.mitarbeiter.fields.email}</p>
                        )}
                      </div>
                      <div className="flex-shrink-0">
                        <Badge variant="secondary" className="text-lg font-bold">
                          {item.schichtenCount}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Schichtvorlagen Übersicht */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-orange-600" />
              Verfügbare Schichtvorlagen
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.schichtvorlagen.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <Clock className="h-12 w-12 mx-auto mb-3 opacity-30" />
                <p>Keine Schichtvorlagen definiert</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {data.schichtvorlagen.map((vorlage) => (
                  <div key={vorlage.record_id} className="p-4 border border-gray-200 rounded-lg hover:border-blue-300 hover:shadow-md transition-all">
                    <div className="flex items-start justify-between mb-2">
                      <h3 className="font-semibold text-gray-900">{vorlage.fields.schichtname || 'Unbenannt'}</h3>
                      <Badge variant="outline" className="text-xs">
                        Template
                      </Badge>
                    </div>
                    {(vorlage.fields.startzeit || vorlage.fields.endzeit) && (
                      <div className="flex items-center gap-2 text-sm text-gray-600 mb-2">
                        <Clock className="h-4 w-4" />
                        <span>{vorlage.fields.startzeit || '?'} - {vorlage.fields.endzeit || '?'}</span>
                      </div>
                    )}
                    {vorlage.fields.beschreibung && (
                      <p className="text-xs text-gray-500 line-clamp-2">{vorlage.fields.beschreibung}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Verfügbarkeit heute - Details */}
        {verfuegbarkeitenHeute.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-green-600" />
                Verfügbarkeit heute ({format(today, 'dd.MM.yyyy')})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {verfuegbarkeitenHeute.map((verf) => {
                  const status = verf.fields.verfuegbarkeitsstatus;
                  const statusColor =
                    status === 'verfuegbar' ? 'bg-green-100 text-green-800 border-green-200' :
                    status === 'nicht_verfuegbar' ? 'bg-red-100 text-red-800 border-red-200' :
                    'bg-yellow-100 text-yellow-800 border-yellow-200';

                  const statusLabel =
                    status === 'verfuegbar' ? 'Verfügbar' :
                    status === 'nicht_verfuegbar' ? 'Nicht verfügbar' :
                    'Eingeschränkt';

                  return (
                    <div key={verf.record_id} className={`p-3 border rounded-lg ${statusColor}`}>
                      <p className="font-semibold text-sm mb-1">
                        {getMitarbeiterName(verf.fields.mitarbeiter)}
                      </p>
                      <Badge variant="secondary" className="text-xs mb-2">
                        {statusLabel}
                      </Badge>
                      {verf.fields.notizen && (
                        <p className="text-xs mt-2 italic">"{verf.fields.notizen}"</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
