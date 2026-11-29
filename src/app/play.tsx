import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Echo } from '@/arcade/games/Echo';
import { Pairs } from '@/arcade/games/Pairs';
import { Stop } from '@/arcade/games/Stop';
import { gameById, GameId, paidPlaysLeft } from '@/arcade/minigames';
import { Btn } from '@/components/Btn';
import { Panel } from '@/components/Panel';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { useClock } from '@/hooks/useClock';
import { useArcade } from '@/store/useArcade';
import { useTheme } from '@/theme/ThemeProvider';

const BOARD: Record<GameId, React.ComponentType<{ onFinish: (score: number) => void }>> = { stop: Stop, pairs: Pairs, echo: Echo };

type Result = { score: number; tickets: number; best: boolean; paid: boolean };

export default function Play() {
  const { colors } = useTheme();
  const router = useRouter();
  const { today } = useClock();
  const params = useLocalSearchParams<{ game?: string }>();
  const game = gameById(params.game);
  const data = useArcade((s) => s.data);
  const recordPlay = useArcade((s) => s.recordPlay);
  // Each new run gets a new number, which remounts the board with a fresh game.
  const [run, setRun] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  const finish = useCallback(
    (score: number) => {
      if (!game) return;
      const paid = paidPlaysLeft(useArcade.getState().data, game.id, today) > 0;
      setResult({ score, paid, ...recordPlay(game.id, score, today) });
      setPlaying(false);
    },
    [game, recordPlay, today]
  );

  if (!game) return <Redirect href="/minigames" />;

  const Board = BOARD[game.id];
  const left = paidPlaysLeft(data, game.id, today);
  const start = () => {
    setResult(null);
    setRun((n) => n + 1);
    setPlaying(true);
  };

  return (
    <Screen title={game.name} subtitle={`${data.tickets} ${data.tickets === 1 ? 'ticket' : 'tickets'}`} back>
      {playing ? (
        <Panel>
          <Board key={run} onFinish={finish} />
        </Panel>
      ) : (
        <>
          {result && (
            <Panel title="Result" icon="flag-checkered">
              <View style={styles.block}>
                <Txt variant="number" size={34} center>{`${result.score} ${game.scoreLabel}`}</Txt>
                <Txt variant="heading" center color={result.tickets > 0 ? colors.gold : 'dim'}>
                  {result.tickets > 0
                    ? `+${result.tickets} ${result.tickets === 1 ? 'ticket' : 'tickets'}`
                    : result.paid
                      ? `no ticket this time — ${game.tiers[0]} ${game.scoreLabel} earns one`
                      : 'practice run — no tickets'}
                </Txt>
                {result.best && (
                  <Txt variant="caption" center color="accent">
                    new best score
                  </Txt>
                )}
              </View>
            </Panel>
          )}
          <Panel title="How to play" icon="information-outline">
            <View style={styles.block}>
              <Txt>{game.blurb}</Txt>
              <Txt variant="caption" color="dim">
                {`${game.tiers[0]} ${game.scoreLabel} earns 1 ticket, ${game.tiers[1]} earns 2. ${left > 0 ? `${left} paid ${left === 1 ? 'play' : 'plays'} left today.` : 'No paid plays left today, so this one is practice.'}`}
              </Txt>
              <Btn label={result ? 'Play again' : 'Start'} icon="play" onPress={start} />
              {result && <Btn label="Spend tickets" icon="star-four-points" variant="secondary" onPress={() => router.push('/banner')} />}
            </View>
          </Panel>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { gap: 12 },
});
