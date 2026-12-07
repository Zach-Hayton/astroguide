'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { observatories, type ObservatoryId } from '@/lib/astro/l2';

const missions = ['jwst', 'roman'] as const;

export default function L2Information({
  selected,
  onSelect,
}: {
  selected: ObservatoryId | null;
  onSelect: (id: ObservatoryId | null) => void;
}) {
  return (
    <div className="l2-information">
      <Tabs
        value={selected ?? 'overview'}
        onValueChange={(value) =>
          onSelect(value === 'jwst' || value === 'roman' ? value : null)
        }
      >
        <TabsList
          className="l2-mission-tabs"
          aria-label="Lagrange Point 2 information"
        >
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="jwst">JWST</TabsTrigger>
          <TabsTrigger value="roman">NGRST</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">
          <h2>Observatories at L2</h2>
          <p>
            Sun–Earth L2 is about 1.5 million kilometers beyond Earth, away from
            the Sun. Webb and Roman trace different three-dimensional halo paths
            around the L2 region as it moves around the Sun with Earth.
          </p>
          <p>
            The orbit paths and spacecraft positions are illustrative.
            Spacecraft sizes are exaggerated for visibility.
          </p>
        </TabsContent>
        {missions.map((id) => {
          const mission = observatories[id];
          return (
            <TabsContent value={id} key={id}>
              <h2>{mission.name}</h2>
              <p>{mission.description}</p>
              <p className="eyebrow">{mission.status}</p>
              <dl>
                {mission.facts.map(([name, value]) => (
                  <div key={name}>
                    <dt>{name}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <a href={mission.source} target="_blank" rel="noreferrer">
                NASA · Mission information ↗
              </a>
              <p>
                {mission.credit}
                {mission.modelSource && (
                  <>
                    {' · '}
                    <a
                      href={mission.modelSource}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Model source
                    </a>
                    {' · '}
                    <a
                      href="https://creativecommons.org/licenses/by/4.0/"
                      target="_blank"
                      rel="noreferrer"
                    >
                      License
                    </a>
                  </>
                )}
              </p>
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}
