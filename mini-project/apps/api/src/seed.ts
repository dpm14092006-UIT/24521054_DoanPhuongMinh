import { SAMPLE_TEAM, samplePetition, sampleMatches, sampleReels, sampleTable } from './data/sample';
import { PetitionModel, ReelModel, StreakModel } from './models';

/** Nạp dữ liệu MẪU nếu DB còn trống. Gọi lại nhiều lần không tạo trùng. */
export async function seedSampleData(): Promise<void> {
  await PetitionModel.updateOne({ _id: samplePetition._id }, { $setOnInsert: { ...samplePetition, count: 0 } }, { upsert: true });
  await StreakModel.updateOne({ team: SAMPLE_TEAM }, { $setOnInsert: { team: SAMPLE_TEAM, isSample: true, matches: sampleMatches, table: sampleTable } }, { upsert: true });
  for (const r of sampleReels) {
    await ReelModel.updateOne({ clientRequestId: r.clientRequestId }, { $setOnInsert: { ...r, isSample: true } }, { upsert: true });
  }
}
