"""Makes the sounds of what happens in the café: python art/sounds.py assets
door.wav is the street for a moment, while the door is open, and machine.wav is the coffee machine."""
import math, os, random, struct, sys, wave

RATE = 16000


def low(values, cut):
    """Takes off what is higher than `cut`."""
    k, a, out = 1 - math.exp(-math.tau * cut / RATE), 0, []
    for v in values:
        a += k * (v - a)
        out.append(a)
    return out


def noise(seconds, seed):
    pick = random.Random(seed)
    return [pick.uniform(-1, 1) for _ in range(int(seconds * RATE))]


def between(t, start, rise, stop, fall):
    """0 to 1: up from `start` in `rise` seconds, and down before `stop` in `fall`."""
    return max(0, min(1, (t - start) / rise, (stop - t) / fall))


def door():
    long = 2.6
    street, latch = low(low(noise(long, 1), 700), 900), noise(long, 2)
    out = []
    for i, (far, near) in enumerate(zip(street, latch)):
        t = i / RATE
        value = far * 1.5 * between(t, 0.12, 0.5, long, 1.3) * (0.8 + 0.2 * math.sin(t * 5))
        # The handle, two small bells on the door, and the wood as it falls shut
        value += near * 0.12 * math.exp(-90 * max(0, t - 0.04)) * (t > 0.04)
        for start, pitch in ((0.2, 2093), (0.34, 2637), (0.52, 2093)):
            if t > start:
                value += 0.05 * math.exp(-(t - start) / 0.28) * math.sin(math.tau * pitch * (t - start))
        if t > 1.9:
            value += 0.35 * math.exp(-(t - 1.9) * 24) * math.sin(math.tau * 78 * (t - 1.9))
        out.append(value * min(1, (long - t) / 0.1))
    return out


def machine():
    long = 3.4
    air = noise(long, 3)
    dull = low(air, 1500)
    out = []
    for i, (bright, dark) in enumerate(zip(air, dull)):
        t = i / RATE
        # The pump hums, then steam goes through the milk and gets lower as it warms up
        pump = (math.sin(math.tau * 98 * t) + 0.5 * math.sin(math.tau * 196 * t)) * 0.11 * between(t, 0, 0.2, 1.5, 0.3)
        steam = (0.75 * dark + 0.13 * (bright - dark)) * 0.6 * between(t, 1.3, 0.35, long, 0.9) * (0.85 + 0.15 * math.sin(math.tau * 11 * t))
        out.append(pump + steam)
    return out


for name, make in (('door', door), ('machine', machine)):
    values = make()
    most = max(map(abs, values))
    with wave.open(os.path.join(sys.argv[1], f'{name}.wav'), 'wb') as file:
        file.setnchannels(1)
        file.setsampwidth(2)
        file.setframerate(RATE)
        file.writeframes(b''.join(struct.pack('<h', int(32767 * 0.5 * v / most)) for v in values))
