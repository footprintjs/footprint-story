# shapes3d — what is drawn, as shapes that can be measured

A 3D scene at a moment, as solids that each know how far a point is from them; and from that how near two of them are, how far one is in
another, and how far it has to go to be out. Two folders ask: [../check3d](../check3d/README.md), which looks for what is wrong, and
[../scene3d](../scene3d/README.md), which puts a thing where words say it stands.

| file | its one job |
|---|---|
| `shapes.js` | what is there at a moment, as shapes that know how far a point is from them |
| `meet.js` | how far apart two shapes are, how thick what they share is, how far one falls |
| `out.js` | how far one has to go, a given way, to be out of the other: searched for, as a check may |
| `facets.js` | a shape as flat faces, with their edges and corners |
| `inset.js` | an outline a hair smaller all the way round, its holes a hair wider: what comes down may graze what it goes past |
| `land.js` | where one comes down on another: worked out by those, so that a thin rim holds as a thick one does |

It knows nothing of what is right or wrong. A skin is taken as the shapes it is melted from, and a cloth not at all; what lies on a skin is let down onto the melted one by
`scene3d/rest.js`.
