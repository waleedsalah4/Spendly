import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { usePerformanceData } from '@/features/settings/hooks';
import { useFormatters } from '@/hooks/use-formatters';

/**
 * Dev-only performance controls (phase 9.5b). This card is rendered only behind
 * `__DEV__` on Settings → Data. It seeds exactly 10,000 tagged rows, measures
 * the main read paths, and removes only those rows again.
 */
export function PerformanceSection() {
  const { t } = useTranslation();
  const f = useFormatters();
  const { busy, count, results, error, seed, benchmark, clear } = usePerformanceData();
  const [message, setMessage] = useState<string | null>(null);

  const runSeed = async () => {
    setMessage(null);
    const result = await seed();
    if (!result) return;
    setMessage(
      t('settings.performance.seeded', {
        count: f.integer(result.count),
        ms: f.integer(Math.round(result.durationMs)),
      }),
    );
  };

  const runBenchmark = async () => {
    setMessage(null);
    await benchmark();
  };

  const runClear = async () => {
    setMessage(null);
    const removed = await clear();
    if (removed === null) return;
    setMessage(t('settings.performance.cleared', { count: f.integer(removed) }));
  };

  const disabled = busy !== null;

  return (
    <Card>
      <View className="gap-3">
        <Text className="text-base font-medium text-text">{t('settings.performance.title')}</Text>
        <Text className="text-xs text-text-muted">{t('settings.performance.body')}</Text>
        <Text className="text-xs text-text-muted">
          {t('settings.performance.count', {
            count: count === null ? '—' : f.integer(count),
          })}
        </Text>

        <Button
          label={t('settings.performance.seed')}
          icon="database-outline"
          disabled={disabled}
          onPress={() => {
            void runSeed();
          }}
        />
        <Button
          label={t('settings.performance.benchmark')}
          variant="secondary"
          icon="timer-outline"
          disabled={disabled}
          onPress={() => {
            void runBenchmark();
          }}
        />
        <Button
          label={t('settings.performance.clear')}
          variant="secondary"
          icon="delete-outline"
          disabled={disabled}
          onPress={() => {
            void runClear();
          }}
        />

        {busy ? <Text className="text-xs text-text-muted">{t('common.loading')}</Text> : null}
        {message ? <Text className="text-xs text-success">{message}</Text> : null}
        {error ? (
          <Text className="text-xs text-danger">{t('settings.performance.failed')}</Text>
        ) : null}

        {results ? (
          <View className="gap-1">
            <Text className="text-xs font-semibold text-text-muted">
              {t('settings.performance.results')}
            </Text>
            {results.map((result) => (
              <View key={result.labelKey} className="flex-row items-center justify-between gap-2">
                <Text className="flex-1 text-xs text-text-muted">{t(result.labelKey)}</Text>
                <Text className="text-xs font-semibold text-text">
                  {f.integer(Math.round(result.ms))} ms
                  {result.detail ? ` · ${f.integer(Number(result.detail))}` : ''}
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <Text className="text-xs text-text-muted">{t('settings.performance.noResults')}</Text>
        )}
      </View>
    </Card>
  );
}
