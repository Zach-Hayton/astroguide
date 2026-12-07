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
      <h2>Observatories at L2</h2>
      <p>
        Sun–Earth L2 is about 1.5 million kilometers beyond Earth, away from the
        Sun. Webb and Roman trace different three-dimensional halo paths around
        the L2 region as it moves around the Sun with Earth.
      </p>
      <Tabs
        value={selected}
        onValueChange={(value) =>
          onSelect(value === 'jwst' || value === 'roman' ? value : null)
        }
      >
        <TabsList className="l2-mission-tabs" aria-label="L2 observatory">
          <TabsTrigger value="jwst">JWST</TabsTrigger>
          <TabsTrigger value="roman">NGRST</TabsTrigger>
        </TabsList>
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
