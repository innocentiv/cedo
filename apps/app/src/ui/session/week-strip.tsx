import { StyleSheet, View } from 'react-native'
import type { WeekDay } from '@cedo/contract'
import { AreaMix } from '../art/area-mix.tsx'
import { Text } from '../text.tsx'
import { WEEK_DAY, color, stroke } from '../tokens.ts'

/**
 * The week at a glance (#25): a mark per day, Monday first, its initial and date over it. A day
 * trained holds what it worked, by area (`areaMix`); one gone by without a session is the raised
 * ground; today is ringed in chalk; a day still to come is open — a plan is a sequence, so nothing
 * is shown on it.
 */
export function WeekStrip({
  days,
  testID,
}: {
  readonly days: readonly WeekDay[]
  readonly testID: string
}): React.JSX.Element {
  return (
    <View style={styles.strip} testID={testID}>
      {days.map((day) => (
        <View
          key={day.index}
          accessibilityLabel={`${day.initial} ${String(day.date)}${day.trained ? ', trained' : ''}`}
          testID={`${testID}-${String(day.index)}${day.trained ? '-trained' : ''}`}
          style={styles.day}
        >
          <Text variant="dayMark" tone={day.today ? 'default' : 'muted'}>
            {`${day.initial} ${String(day.date)}`}
          </Text>
          <View
            style={[
              styles.mark,
              day.trained || day.today || day.ahead ? null : styles.past,
              day.ahead ? styles.ahead : null,
              day.today ? styles.today : null,
            ]}
          >
            <AreaMix mix={day.mix} stacked />
          </View>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', gap: WEEK_DAY.gap },
  day: { flex: 1, minWidth: 0, alignItems: 'center', gap: WEEK_DAY.gap },
  mark: {
    alignSelf: 'stretch',
    height: WEEK_DAY.height,
    borderRadius: WEEK_DAY.radius,
    overflow: 'hidden',
  },
  past: { backgroundColor: color.surface },
  ahead: { borderWidth: stroke.hairline, borderColor: color.border },
  today: { borderWidth: stroke.bold, borderColor: color.text, padding: WEEK_DAY.inset },
})
