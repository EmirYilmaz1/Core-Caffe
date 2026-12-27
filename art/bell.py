"""Makes the small bell that rings when a subagent has finished: python art/bell.py assets/bell.wav"""
import math, struct, sys, wave

RATE, SECONDS = 22050, 1.1
# Partials of a counter bell: pitch against the note, loudness, seconds to die away
PARTIALS = [(1, 1.0, 0.45), (2.0, 0.5, 0.3), (2.76, 0.35, 0.2), (5.4, 0.18, 0.09)]
NOTES = [(0.0, 1174.7), (0.11, 1568.0)]


def sample(t):
    total = 0
    for start, pitch in NOTES:
        age = t - start
        if age < 0:
            continue
        rise = min(1, age / 0.003)
        total += rise * sum(loud * math.exp(-age / fade) * math.sin(math.tau * pitch * ratio * age) for ratio, loud, fade in PARTIALS)
    return total * 0.16 * min(1, (SECONDS - t) / 0.05)


with wave.open(sys.argv[1], 'wb') as out:
    out.setnchannels(1)
    out.setsampwidth(2)
    out.setframerate(RATE)
    out.writeframes(b''.join(struct.pack('<h', int(32767 * max(-1, min(1, sample(i / RATE))))) for i in range(int(RATE * SECONDS))))
