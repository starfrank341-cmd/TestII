"""Two connected themes for the night raid. Run python music/raid.py."""
from routes import compose, np, render, patterns

for name, bpm, roots, lead, beats, variation, phrases in [
    ("lake", 114, [40,43,38,45,40,47,43,38], "bell", [0,2.5,4,7], 4, [
        [76,83,81,79,76,71,74,76], [74,81,79,78,76,81,83,81],
        [76,83,88,86,83,81,78,76], [79,83,86,81,78,74,71,74]]),
    ("watch", 150, [40,41,40,47,45,43,41,35], "pluck", [0,1.5,3,4,6,7], 12, [
        [76,83,81,79,77,84,83,77], [76,76,83,88,87,83,78,75],
        [81,88,84,81,79,83,86,83], [77,84,83,81,78,75,71,75]])]:
    compose.rng = np.random.default_rng(900 + variation)
    motifs = []
    for i, phrase in enumerate(phrases):
        at = patterns[(i + 2) % 4] + [16]
        motifs.append([(at[k], n, at[k+1]-at[k]) for k,n in enumerate(phrase)])
    render(name,bpm,roots,motifs,(lead,beats,variation))
