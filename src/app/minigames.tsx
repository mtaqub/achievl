import { useRouter } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { GAMES, PAID_PLAYS, paidPlaysLeft } from '@/arcade/minigames';
import { Divider, Row } from '@/components/controls';
import { Icon } from '@/components/Icon';
import { Panel } from '@/components/Panel';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { useClock } from '@/hooks/useClock';
import { useArcade } from '@/store/useArcade';
import { useTheme } from '@/theme/ThemeProvider';

export default function Minigames() {
  const { colors } = useTheme();
  const router = useRouter();
  const { today } = useClock();
  const data = useArcade((s) => s.data);

  return (
    <Screen title="Minigames" subtitle={`${data.tickets} ${data.tickets === 1 ? 'ticket' : 'tickets'}`} back>
      <Panel>
        <Txt variant="caption" color="dim">
          {`Quick games that pay banner tickets: one for a good score, two for a great one. The first ${PAID_PLAYS} plays of each game pay every day; after that it is practice.`}
        </Txt>
      </Panel>
      <Panel title="Games" icon="controller-classic">
        {GAMES.map((game, i) => {
          const left = paidPlaysLeft(data, game.id, today);
          const best = data.bestScores[game.id];
          return (
            <View key={game.id}>
              {i > 0 && <Divider />}
              <Row
                icon={game.icon}
                iconColor={left > 0 ? colors.accent : colors.textDim}
                title={game.name}
                subtitle={`${left > 0 ? `${left} paid ${left === 1 ? 'play' : 'plays'} left today` : 'practice only until tomorrow'}${best ? ` · best ${best} ${game.scoreLabel}` : ''}`}
                onPress={() => router.push({ pathname: '/play', params: { game: game.id } })}
                right={<Icon name="chevron-right" size={24} color={colors.textDim} />}
                accessibilityLabel={`Play ${game.name}`}
              />
            </View>
          );
        })}
      </Panel>
    </Screen>
  );
}
