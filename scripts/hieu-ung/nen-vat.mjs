/**
 * Nén tệp mô hình do vat.py xuất ra rồi cất vào static/hieu-ung/vat.glb.
 *
 *     node scripts/hieu-ung/nen-vat.mjs <tệp .glb vừa xuất>
 */
import { statSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const OUT = 'static/hieu-ung/vat.glb';
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(process.argv[2]);
await doc.transform(dedup(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
await io.write(OUT, doc);
console.log(OUT, Math.round(statSync(OUT).size / 1024), 'KB,', doc.getRoot().listNodes().map((it) => it.getName()).join(' '));
