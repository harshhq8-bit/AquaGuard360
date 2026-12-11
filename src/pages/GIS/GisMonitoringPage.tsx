import { MapPin, Navigation } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { useAppState } from '../../context/AppStateContext';
import { evaluateDemoStress } from '../../data/demoData';
import { formatLocalDateTime, formatNumber } from '../../lib/utils';

export function GisMonitoringPage() {
  const { sites, readings, activeRole, updateSiteCoordinates, setSelectedSiteId } = useAppState();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [latInput, setLatInput] = useState('');
  const [lonInput, setLonInput] = useState('');
  const [error, setError] = useState('');

  const saveCoords = (siteId: string) => {
    const lat = Number(latInput);
    const lon = Number(lonInput);
    if (Number.isNaN(lat) || Number.isNaN(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      setError('Enter valid latitude (-90 to 90) and longitude (-180 to 180).');
      return;
    }
    setError('');
    updateSiteCoordinates(siteId, lat, lon);
    setEditingId(null);
  };

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader
          title="GIS / Multi-Borewell Station Registry"
          subtitle="Geographical coordinates are never invented — authorized administrators configure verified site coordinates"
          action={<Badge tone="info">GIS-READY ARCHITECTURE</Badge>}
        />

        <div className="rounded-xl border border-dashed ag-border p-5 mb-4 text-center space-y-2">
          <Navigation className="w-7 h-7 text-cyan-400 mx-auto" />
          <p className="text-sm font-semibold">Spatial Map Layer Ready for Verified Coordinates</p>
          <p className="text-xs ag-text-muted max-w-2xl mx-auto">
            No real-world GPS coordinates are pre-filled or fabricated. Once administrators assign latitude/longitude to registered monitoring stations in Phase 2/6, interactive map pins render live stress and extraction status here.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sites.map((site) => {
            const reading = readings[site.id];
            const stress = evaluateDemoStress(site, reading);
            return (
              <div key={site.id} className="ag-card-subtle rounded-xl p-4 text-xs space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-sm flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-cyan-400" /> {site.name}
                    </p>
                    <p className="ag-text-muted">{site.facility} • {site.deviceId}</p>
                  </div>
                  <Badge tone={stress.classification === 'critical' ? 'critical' : stress.classification === 'warning' ? 'warning' : 'normal'}>
                    {stress.classification}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="ag-text-muted block">Water Level</span>
                    <strong>{formatNumber(reading?.waterLevelM, 1)} m</strong>
                  </div>
                  <div>
                    <span className="ag-text-muted block">Extraction Today</span>
                    <strong>{reading?.cumulativeExtractionLitres.toLocaleString() ?? 'N/A'} L</strong>
                  </div>
                  <div>
                    <span className="ag-text-muted block">Coordinates</span>
                    <strong>
                      {site.coordinatesConfigured && site.latitude !== null && site.longitude !== null
                        ? `${site.latitude.toFixed(4)}, ${site.longitude.toFixed(4)}`
                        : 'Not configured'}
                    </strong>
                  </div>
                  <div>
                    <span className="ag-text-muted block">Last Update</span>
                    <strong>{formatLocalDateTime(site.lastUpdateIso)}</strong>
                  </div>
                </div>

                {editingId === site.id ? (
                  <div className="space-y-2 pt-2 border-t ag-border">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        step="0.0001"
                        placeholder="Latitude"
                        value={latInput}
                        onChange={(e) => setLatInput(e.target.value)}
                        className="rounded-md border ag-border bg-transparent px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        step="0.0001"
                        placeholder="Longitude"
                        value={lonInput}
                        onChange={(e) => setLonInput(e.target.value)}
                        className="rounded-md border ag-border bg-transparent px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    {error ? <p className="text-rose-400">{error}</p> : null}
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => saveCoords(site.id)}
                        className="px-3 py-1 rounded-md bg-cyan-500 text-slate-950 font-semibold cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3 py-1 rounded-md border ag-border cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setSelectedSiteId(site.id)}
                      className="px-2.5 py-1 rounded-md border ag-border hover:bg-slate-500/10 cursor-pointer"
                    >
                      Inspect Station
                    </button>
                    {activeRole === 'administrator' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(site.id);
                          setLatInput(site.latitude !== null ? String(site.latitude) : '');
                          setLonInput(site.longitude !== null ? String(site.longitude) : '');
                        }}
                        className="px-2.5 py-1 rounded-md border border-cyan-500/40 text-cyan-300 cursor-pointer"
                      >
                        Configure Coordinates
                      </button>
                    ) : null}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
