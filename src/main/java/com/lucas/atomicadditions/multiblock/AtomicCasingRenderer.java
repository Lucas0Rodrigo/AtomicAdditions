package com.lucas.atomicadditions.multiblock;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import com.mojang.math.Axis;
import java.util.ArrayList;
import java.util.List;
import mekanism.client.render.MekanismRenderType;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.blockentity.BlockEntityRenderer;
import net.minecraft.client.renderer.blockentity.BlockEntityRendererProvider;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;
import net.minecraft.world.phys.AABB;
import org.joml.Matrix4f;
import com.lucas.atomicadditions.AtomicAdditions;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.Level;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.LightTexture;
import net.minecraft.client.renderer.block.BlockRenderDispatcher;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.client.resources.model.BakedModel;
import net.minecraft.world.level.block.state.BlockState;
import net.neoforged.neoforge.client.model.data.ModelData;
import net.minecraft.client.renderer.block.model.BakedQuad;
import net.minecraft.core.Direction;
import net.minecraft.util.RandomSource;
import net.minecraft.client.resources.model.ModelManager;
import net.minecraft.world.level.block.state.properties.DirectionProperty;
import net.minecraft.world.level.block.state.properties.Property;
import net.minecraft.core.Vec3i;
import com.lucas.atomicadditions.AtomicConfig;

public class AtomicCasingRenderer
        implements BlockEntityRenderer<AtomicCasingBlockEntity> {

    // ---- Brilho de calor das bobinas (ajuste aqui conforme os prints) ----
    // Opacidade máxima da textura quente (1.0 = substitui totalmente a original).
    private static final float HEAT_ALPHA_MAX = 0.95F;
    // Cada face quente é afastada um pouco do modelo original (em blocos),
    // para as duas texturas não brigarem pela mesma profundidade.
    private static final float HEAT_NORMAL_OFFSET = 0.004F;
    private static final float HEAT_UP_RATE = 0.12F;
    private static final float HEAT_DOWN_RATE = 0.04F;
    private static final float HEAT_PULSE_SPEED = 0.25F;

    private static final Direction[] HEAT_QUAD_SIDES = {
            null,
            Direction.DOWN,
            Direction.UP,
            Direction.NORTH,
            Direction.SOUTH,
            Direction.WEST,
            Direction.EAST
    };

    private static final float SPHERE_RADIUS =
            0.285F;

    private static final float ORBIT_RADIUS =
            0.62F;

    private static final float ORBIT_PHASE_OFFSET =
            Mth.PI;

    private static final float IDLE_BOB_AMPLITUDE =
            0.11F;

    private static final float IDLE_BOB_SPEED =
            0.055F;

    private static final float MAX_ORBIT_SPEED =
            1.22F;

    private static final float MAX_SPIN_SPEED =
            14.0F;

    private static final float CORE_RADIUS =
            SPHERE_RADIUS * 0.80F;

    private static final float CORE_ALPHA =
            0.60F;

    private static final int TRAIL_SEGMENTS =
            18;

    private static final float TRAIL_STEP_ANGLE =
            0.075F;

    private static final float TRAIL_RADIUS =
            SPHERE_RADIUS * 0.80F;

    private static final float ATMOSPHERE_RADIUS =
            0.47F;

    private static final int ATMOSPHERE_ARCS =
            34;

    private static final int RANDOM_FLASHES =
            22;

    private static final double MAX_REFERENCE_ENERGY =
            80_000_000D;

    private static final int SPHERE_SEGMENTS =
            14;

    private static final int SPHERE_RINGS =
            8;

    private float orbitAngle =
            0F;

    private long lastOrbitTick =
            -1;

    public AtomicCasingRenderer(
            BlockEntityRendererProvider.Context context
    ) {
    }

    // Render from the master even when its own chunk section is occluded.
    @Override
    public boolean shouldRenderOffScreen(AtomicCasingBlockEntity blockEntity) {
        return true;
    }

    // The effects occupy the whole multiblock, so cull against its bounds.
    @Override
    public AABB getRenderBoundingBox(AtomicCasingBlockEntity blockEntity) {
        AtomicMultiblockData multiblock = blockEntity.getMultiblock();
        if (multiblock == null || !multiblock.isFormed()) {
            return new AABB(blockEntity.getBlockPos());
        }
        BlockPos min = multiblock.getMinPos();
        return new AABB(min.getX(), min.getY(), min.getZ(),
                min.getX() + multiblock.width(),
                min.getY() + multiblock.height(),
                min.getZ() + multiblock.length());
    }

    @Override
    public void render(
            AtomicCasingBlockEntity blockEntity,
            float partialTick,
            PoseStack poseStack,
            MultiBufferSource buffer,
            int packedLight,
            int packedOverlay
    ) {
        AtomicMultiblockData multiblock =
                blockEntity.getMultiblock();

        if (multiblock == null
                || !blockEntity.isMaster()
                || !multiblock.isFormed()) {
            return;
        }

        renderCoilHeat(
                blockEntity,
                multiblock,
                partialTick,
                poseStack,
                buffer
        );

        List<Integer> colors =
                getActiveInputColors(
                        multiblock
                );

        if (colors.isEmpty()) {
            return;
        }

        poseStack.pushPose();

        double centerX =
                multiblock.getMinPos().getX()
                        + multiblock.width() / 2D
                        - blockEntity.getBlockPos().getX();

        double centerY =
                multiblock.getMinPos().getY()
                        + multiblock.height() / 2D
                        - blockEntity.getBlockPos().getY();

        double centerZ =
                multiblock.getMinPos().getZ()
                        + multiblock.length() / 2D
                        - blockEntity.getBlockPos().getZ();

        poseStack.translate(
                centerX,
                centerY,
                centerZ
        );

        double gameTime =
                blockEntity.getLevel().getGameTime()
                        + partialTick;

        float energyFactor =
                (float) Math.min(
                        1D,
                        multiblock.renderEnergy
                                / MAX_REFERENCE_ENERGY
                );

        boolean active =
                multiblock.renderProcessed > 0;

        float orbitFactor =
                active
                        ? energyFactor
                        : 0F;

        updateOrbit(
                blockEntity,
                orbitFactor,
                partialTick
        );

        float idleBob =
                (float) Math.sin(
                        gameTime * IDLE_BOB_SPEED
                ) * IDLE_BOB_AMPLITUDE;

        float spin =
                active
                        ? (float) (
                        gameTime
                                * MAX_SPIN_SPEED
                                * energyFactor
                )
                        : 0F;

        VertexConsumer consumer =
                buffer.getBuffer(
                        MekanismRenderType.MEK_LIGHTNING
                );

        List<Vec3> spherePositions =
                new ArrayList<>(
                        colors.size()
                );

        for (int index = 0;
             index < colors.size();
             index++) {

            int color =
                    colors.get(index);

            float localAngle =
                    orbitAngle;

            if (colors.size() > 1
                    && index == 1) {

                localAngle +=
                        ORBIT_PHASE_OFFSET;
            }

            float effectiveOrbitRadius =
                    ORBIT_RADIUS
                            * (
                            1.0F
                                    - 0.25F
                                    * energyFactor
                    );

            float orbitX =
                    Mth.cos(localAngle)
                            * effectiveOrbitRadius;

            float orbitZ =
                    Mth.sin(localAngle)
                            * effectiveOrbitRadius;

            float orbitY =
                    idleBob;

            Vec3 spherePosition =
                    new Vec3(
                            orbitX,
                            orbitY,
                            orbitZ
                    );

            spherePositions.add(
                    spherePosition
            );

            poseStack.pushPose();

            poseStack.translate(
                    orbitX,
                    orbitY,
                    orbitZ
            );

            if (active
                    && energyFactor > 0F) {

                poseStack.mulPose(
                        Axis.YP.rotationDegrees(
                                spin
                        )
                );

                poseStack.mulPose(
                        Axis.XP.rotationDegrees(
                                spin * 0.47F
                        )
                );
            }

            renderSphere(
                    poseStack,
                    consumer,
                    color,
                    SPHERE_RADIUS,
                    0.92F,
                    spin
            );

            int coreColor =
                    isCoreWhite(
                            gameTime,
                            index
                    )
                            ? 0xFFFFFF
                            : color;

            renderSphere(
                    poseStack,
                    consumer,
                    coreColor,
                    CORE_RADIUS,
                    CORE_ALPHA,
                    0F
            );

            if (active
                    && energyFactor > 0F) {

                renderAtmosphere(
                        poseStack,
                        consumer,
                        energyFactor,
                        gameTime,
                        index
                );
            }

            poseStack.popPose();
        }

        if (active
                && energyFactor > 0F) {

            for (int index = 0;
                 index < spherePositions.size();
                 index++) {

                int color =
                        colors.get(index);

                float localAngle =
                        orbitAngle;

                if (colors.size() > 1
                        && index == 1) {

                    localAngle +=
                            ORBIT_PHASE_OFFSET;
                }

                float effectiveOrbitRadius =
                        ORBIT_RADIUS
                                * (
                                1.0F
                                        - 0.25F
                                        * energyFactor
                        );

                renderTrail(
                        poseStack,
                        consumer,
                        color,
                        localAngle,
                        effectiveOrbitRadius,
                        energyFactor
                );
            }
        }

        if (active
                && energyFactor > 0F) {

            renderRandomFlashes(
                    poseStack,
                    consumer,
                    energyFactor,
                    gameTime
            );
        }

        poseStack.popPose();
    }

    private record HotCoil(
            float x,
            float y,
            float z,
            boolean niobium,
            float rotX,
            float rotY,
            float red,
            float green,
            float blue,
            float alpha
    ) {
    }

    /**
     * Brilho de calor nas bobinas que estão recebendo energia.
     * Só as peças que esquentam (bobinas, fios e centro) têm um modelo
     * "quente" (texturas *_hot.png), desenhado em luz máxima por cima do
     * original. Conforme o calor sobe, a textura quente vai substituindo a
     * original; o corpo, a porta e os suportes nunca mudam. O calor sobe e
     * desce de forma gradual e pulsa levemente.
     */
    private void renderCoilHeat(
            AtomicCasingBlockEntity blockEntity,
            AtomicMultiblockData multiblock,
            float partialTick,
            PoseStack poseStack,
            MultiBufferSource buffer
    ) {
        Level level = blockEntity.getLevel();

        if (level == null
                || multiblock.coils.isEmpty()
                || !AtomicConfig.heatEffectEnabled()) {
            return;
        }

        double time = level.getGameTime() + partialTick;

        float dt = Double.isNaN(multiblock.coilHeatTime)
                ? 0F
                : (float) Mth.clamp(
                time - multiblock.coilHeatTime,
                0D,
                5D
        );

        multiblock.coilHeatTime = time;

        multiblock.coilHeat.keySet().retainAll(multiblock.coils);

        List<HotCoil> hot = new ArrayList<>();

        for (BlockPos coilPos : multiblock.coils) {
            boolean energized =
                    multiblock.heatedCoils.contains(coilPos);

            float heat =
                    multiblock.coilHeat.getOrDefault(coilPos, 0F);

            float rate =
                    energized ? HEAT_UP_RATE : HEAT_DOWN_RATE;

            heat += ((energized ? 1F : 0F) - heat)
                    * (1F - (float) Math.exp(-rate * dt));

            if (heat < 0.01F && !energized) {
                heat = 0F;
            }

            multiblock.coilHeat.put(coilPos, heat);

            if (heat <= 0F) {
                continue;
            }

            BlockState state = level.getBlockState(coilPos);

            if (state.isAir()) {
                continue;
            }

            float pulse =
                    0.85F + 0.15F * Mth.sin(
                            (float) time * HEAT_PULSE_SPEED
                                    + coilPos.hashCode() * 0.37F
                    );

            // pouco calor: transparente e avermelhado; muito calor: como pintado
            float alpha = Mth.clamp(heat * 1.15F, 0F, 1F) * HEAT_ALPHA_MAX;
            float brightness = 0.88F + 0.12F * (pulse - 0.85F) / 0.15F;
            float red = brightness;
            float green = brightness * Mth.lerp(heat, 0.75F, 1.0F);
            float blue = brightness * Mth.lerp(heat, 0.55F, 1.0F);

            Direction facing = coilFacing(state);

            hot.add(new HotCoil(
                    coilPos.getX() - blockEntity.getBlockPos().getX(),
                    coilPos.getY() - blockEntity.getBlockPos().getY(),
                    coilPos.getZ() - blockEntity.getBlockPos().getZ(),
                    state.getBlock() == AtomicAdditions.NIOBIUM_COIL.get(),
                    rotationX(facing),
                    rotationY(facing),
                    red,
                    green,
                    blue,
                    alpha
            ));
        }

        if (hot.isEmpty()) {
            return;
        }

        drawHotCoils(
                buffer.getBuffer(AtomicRenderTypes.COIL_HEAT),
                poseStack,
                hot
        );
    }

    private void drawHotCoils(
            VertexConsumer consumer,
            PoseStack poseStack,
            List<HotCoil> hotCoils
    ) {
        ModelManager manager =
                Minecraft.getInstance().getModelManager();

        BakedModel missing = manager.getMissingModel();

        RandomSource random = RandomSource.create();

        for (HotCoil coil : hotCoils) {
            BakedModel model = manager.getModel(
                    coil.niobium()
                            ? AtomicHeatModels.NIOBIUM
                            : AtomicHeatModels.MEKANISM
            );

            if (model == null || model == missing) {
                continue;
            }

            poseStack.pushPose();

            poseStack.translate(coil.x(), coil.y(), coil.z());
            poseStack.translate(0.5D, 0.5D, 0.5D);
            poseStack.mulPose(Axis.YP.rotationDegrees(-coil.rotY()));
            poseStack.mulPose(Axis.XP.rotationDegrees(-coil.rotX()));
            poseStack.translate(-0.5D, -0.5D, -0.5D);

            PoseStack.Pose pose = poseStack.last();

            for (Direction side : HEAT_QUAD_SIDES) {
                random.setSeed(42L);

                for (BakedQuad quad : model.getQuads(
                        null,
                        side,
                        random,
                        ModelData.EMPTY,
                        null
                )) {
                    putHotQuad(
                            consumer,
                            pose,
                            quad,
                            coil.red(),
                            coil.green(),
                            coil.blue(),
                            coil.alpha()
                    );
                }
            }

            poseStack.popPose();
        }
    }

    /** Escreve a face com cor e transparência (putBulkData não tem alfa). */
    private static void putHotQuad(
            VertexConsumer consumer,
            PoseStack.Pose pose,
            BakedQuad quad,
            float red,
            float green,
            float blue,
            float alpha
    ) {
        int[] data = quad.getVertices();
        Vec3i normal = quad.getDirection().getNormal();

        for (int i = 0; i < 4; i++) {
            int o = i * 8;

            consumer.addVertex(
                            pose.pose(),
                            Float.intBitsToFloat(data[o])
                                    + normal.getX() * HEAT_NORMAL_OFFSET,
                            Float.intBitsToFloat(data[o + 1])
                                    + normal.getY() * HEAT_NORMAL_OFFSET,
                            Float.intBitsToFloat(data[o + 2])
                                    + normal.getZ() * HEAT_NORMAL_OFFSET
                    )
                    .setColor(red, green, blue, alpha)
                    .setUv(
                            Float.intBitsToFloat(data[o + 4]),
                            Float.intBitsToFloat(data[o + 5])
                    )
                    .setUv1(OverlayTexture.NO_OVERLAY & 65535, OverlayTexture.NO_OVERLAY >>> 16)
                    .setUv2(LightTexture.FULL_BRIGHT & 65535, LightTexture.FULL_BRIGHT >>> 16)
                    .setNormal(
                            pose,
                            normal.getX(),
                            normal.getY(),
                            normal.getZ()
                    );
        }
    }

    /** Lê a direção ("facing") da bobina, a do Mekanism ou a de Nióbio. */
    private static Direction coilFacing(BlockState state) {
        for (Property<?> property : state.getProperties()) {
            if (property instanceof DirectionProperty direction
                    && "facing".equals(direction.getName())) {
                return state.getValue(direction);
            }
        }

        return Direction.UP;
    }

    // Mesmas rotações dos blockstates (Mekanism e Nióbio).
    private static float rotationX(Direction facing) {
        return switch (facing) {
            case DOWN -> 180F;
            case NORTH, SOUTH, EAST, WEST -> -90F;
            default -> 0F;
        };
    }

    private static float rotationY(Direction facing) {
        return switch (facing) {
            case NORTH -> 180F;
            case EAST -> -90F;
            case WEST -> 90F;
            default -> 0F;
        };
    }

    private void updateOrbit(
            AtomicCasingBlockEntity blockEntity,
            float orbitFactor,
            float partialTick
    ) {
        long currentTick =
                blockEntity.getLevel()
                        .getGameTime();

        if (lastOrbitTick < 0) {

            lastOrbitTick =
                    currentTick;

            return;
        }

        long deltaTicks =
                currentTick
                        - lastOrbitTick;

        if (deltaTicks < 0) {

            lastOrbitTick =
                    currentTick;

            return;
        }

        deltaTicks =
                Math.min(
                        deltaTicks,
                        5
                );

        if (orbitFactor > 0F) {

            orbitAngle +=
                    (float) deltaTicks
                            * MAX_ORBIT_SPEED
                            * orbitFactor;

            if (partialTick > 0F) {

                orbitAngle +=
                        partialTick
                                * MAX_ORBIT_SPEED
                                * orbitFactor
                                * 0.016F;
            }
        }

        orbitAngle =
                orbitAngle
                        % Mth.TWO_PI;

        if (orbitAngle < 0F) {

            orbitAngle +=
                    Mth.TWO_PI;
        }

        lastOrbitTick =
                currentTick;
    }

    private List<Integer> getActiveInputColors(
            AtomicMultiblockData multiblock
    ) {
        List<Integer> colors =
                new ArrayList<>(2);

        if (multiblock.renderInput1Color >= 0) {

            colors.add(
                    multiblock.renderInput1Color
            );
        }

        if (multiblock.renderInput2Color >= 0) {

            if (colors.isEmpty()
                    || multiblock.renderInput2Color
                    != colors.get(0)) {

                colors.add(
                        multiblock.renderInput2Color
                );
            }
        }

        return colors;
    }

    private boolean isCoreWhite(
            double gameTime,
            int sphereIndex
    ) {

        long phase =
                (long) Math.floor(
                        gameTime * 18.0
                                + sphereIndex * 0.5
                );

        return (phase & 1L) == 0L;
    }

    private void renderTrail(
            PoseStack poseStack,
            VertexConsumer consumer,
            int color,
            float currentAngle,
            float orbitRadius,
            float energyFactor
    ) {
        Matrix4f matrix =
                poseStack.last().pose();

        Vec3 previous =
                getOrbitPosition(
                        currentAngle,
                        orbitRadius
                );

        float trailScale =
                0.90F
                        + energyFactor
                        * 1.10F;

        for (int i = 1;
             i <= TRAIL_SEGMENTS;
             i++) {

            float distance =
                    i
                            * TRAIL_STEP_ANGLE
                            * trailScale;

            float trailAngle =
                    currentAngle
                            - distance;

            Vec3 point =
                    getOrbitPosition(
                            trailAngle,
                            orbitRadius
                    );

            float fade =
                    1.0F
                            - (
                            i
                                    / (float) (
                                    TRAIL_SEGMENTS
                            )
                    );

            float vertical =
                    (float) Math.sin(
                            distance * 2.0F
                    )
                            * 0.025F
                            * energyFactor;

            point =
                    point.add(
                            0,
                            vertical,
                            0
                    );

            float radius =
                    TRAIL_RADIUS
                            * (
                            0.65F
                                    + energyFactor
                                    * 0.35F
                    )
                            * (
                            0.25F
                                    + fade
                                    * 0.75F
                    );

            float alpha =
                    (
                            0.70F
                                    + energyFactor
                                    * 0.30F
                    )
                            * fade;

            drawLightningTube(
                    matrix,
                    consumer,
                    (float) previous.x,
                    (float) previous.y,
                    (float) previous.z,
                    (float) point.x,
                    (float) point.y,
                    (float) point.z,
                    colorRed(color),
                    colorGreen(color),
                    colorBlue(color),
                    alpha,
                    Math.max(
                            0.005F,
                            radius
                    )
            );

            previous =
                    point;
        }
    }

    private Vec3 getOrbitPosition(
            float angle,
            float radius
    ) {
        return new Vec3(
                Mth.cos(angle)
                        * radius,
                0,
                Mth.sin(angle)
                        * radius
        );
    }

    private void renderAtmosphere(
            PoseStack poseStack,
            VertexConsumer consumer,
            float energyFactor,
            double gameTime,
            int sphereIndex
    ) {
        Matrix4f matrix =
                poseStack.last().pose();

        float radius =
                ATMOSPHERE_RADIUS
                        + energyFactor * 0.035F;

        int arcCount =
                14
                        + Math.round(
                        energyFactor
                                * (
                                ATMOSPHERE_ARCS
                                        - 14
                        )
                );

        for (int i = 0;
             i < arcCount;
             i++) {

            double seed =
                    sphereIndex * 73.71
                            + i * 19.37;

            double latitude =
                    (
                            pseudoRandom(
                                    seed,
                                    0
                            ) * 2.0
                                    - 1.0
                    );

            double longitude =
                    pseudoRandom(
                            seed,
                            1
                    )
                            * Math.PI
                            * 2.0;

            double rotation =
                    gameTime
                            * (
                            0.008
                                    + energyFactor
                                    * 0.025
                    );

            longitude +=
                    rotation;

            double arcLength =
                    0.16
                            + pseudoRandom(
                            seed,
                            2
                    ) * (
                            0.14
                                    + energyFactor
                                    * 0.10
                    );

            float flicker =
                    lightningFlicker(
                            gameTime,
                            seed,
                            0.55F
                    );

            if (flicker <= 0F) {
                continue;
            }

            Vec3 p1 =
                    spherePoint(
                            radius,
                            latitude,
                            longitude
                    );

            Vec3 p2 =
                    spherePoint(
                            radius,
                            latitude,
                            longitude
                                    + arcLength
                    );

            Vec3 middle =
                    spherePoint(
                            radius
                                    + 0.010F
                                    * (float) Math.sin(
                                    gameTime * 0.35
                                            + seed
                            ),
                            latitude,
                            longitude
                                    + arcLength
                                    * 0.50
                    );

            float thickness =
                    0.028F
                            + energyFactor * 0.022F;

            float alpha =
                    flicker
                            * (
                            0.70F
                                    + energyFactor
                                    * 0.30F
                    );

            drawLightningTube(
                    matrix,
                    consumer,
                    (float) p1.x,
                    (float) p1.y,
                    (float) p1.z,
                    (float) middle.x,
                    (float) middle.y,
                    (float) middle.z,
                    1F,
                    1F,
                    1F,
                    alpha,
                    thickness
            );

            drawLightningTube(
                    matrix,
                    consumer,
                    (float) middle.x,
                    (float) middle.y,
                    (float) middle.z,
                    (float) p2.x,
                    (float) p2.y,
                    (float) p2.z,
                    1F,
                    1F,
                    1F,
                    alpha,
                    thickness
            );
        }
    }

    private Vec3 spherePoint(
            float radius,
            double latitude,
            double longitude
    ) {
        double horizontal =
                Math.sqrt(
                        Math.max(
                                0D,
                                1D
                                        - latitude
                                        * latitude
                        )
                );

        return new Vec3(
                Math.cos(longitude)
                        * horizontal
                        * radius,
                latitude
                        * radius,
                Math.sin(longitude)
                        * horizontal
                        * radius
        );
    }

    private void renderRandomFlashes(
            PoseStack poseStack,
            VertexConsumer consumer,
            float energyFactor,
            double gameTime
    ) {
        Matrix4f matrix =
                poseStack.last().pose();

        for (int i = 0;
             i < RANDOM_FLASHES;
             i++) {

            double seed =
                    i * 47.193;

            double frequency =
                    0.006
                            + pseudoRandom(
                            seed,
                            3
                    ) * 0.010;

            long cycle =
                    (long) Math.floor(
                            gameTime
                                    * frequency
                    );

            double progress =
                    gameTime
                            * frequency
                            - cycle;

            if (progress > 0.22) {
                continue;
            }

            if (pseudoRandom(
                    seed,
                    cycle + 100
            ) > 0.60) {
                continue;
            }

            float strength =
                    (float) (
                            1.0
                                    - progress
                                    / 0.22
                    );

            float x =
                    -2.30F
                            + (float) pseudoRandom(
                            seed,
                            cycle + 1
                    ) * 4.60F;

            float y =
                    -2.30F
                            + (float) pseudoRandom(
                            seed,
                            cycle + 2
                    ) * 4.60F;

            float z =
                    -2.30F
                            + (float) pseudoRandom(
                            seed,
                            cycle + 3
                    ) * 4.60F;

            double angleA =
                    pseudoRandom(
                            seed,
                            cycle + 4
                    )
                            * Math.PI
                            * 2.0;

            double angleB =
                    (
                            pseudoRandom(
                                    seed,
                                    cycle + 5
                            ) * 2.0
                                    - 1.0
                    )
                            * Math.PI
                            * 0.5;

            Vec3 direction =
                    new Vec3(
                            Math.cos(angleA)
                                    * Math.cos(angleB),
                            Math.sin(angleB),
                            Math.sin(angleA)
                                    * Math.cos(angleB)
                    ).normalize();

            float length =
                    0.35F
                            + energyFactor
                            * 0.60F;

            Vec3 start =
                    new Vec3(
                            x,
                            y,
                            z
                    );

            Vec3 end =
                    start.add(
                            direction.scale(
                                    length
                            )
                    );

            Vec3 middle =
                    start.add(
                            direction.scale(
                                    length * 0.50F
                            )
                    );

            Vec3 side =
                    direction.cross(
                            Math.abs(
                                    direction.y
                            ) < 0.9
                                    ? new Vec3(
                                    0,
                                    1,
                                    0
                            )
                                    : new Vec3(
                                    1,
                                    0,
                                    0
                            )
                    ).normalize();

            middle =
                    middle.add(
                            side.scale(
                                    0.10F
                                            * Mth.sin(
                                            (float) (
                                                    gameTime
                                                            * 0.9
                                                            + seed
                                            )
                                    )
                            )
                    );

            float thickness =
                    0.048F
                            + energyFactor
                            * 0.038F;

            float alpha =
                    strength
                            * (
                            0.70F
                                    + energyFactor
                                    * 0.30F
                    );

            drawLightningTube(
                    matrix,
                    consumer,
                    (float) start.x,
                    (float) start.y,
                    (float) start.z,
                    (float) middle.x,
                    (float) middle.y,
                    (float) middle.z,
                    1F,
                    1F,
                    1F,
                    alpha,
                    thickness
            );

            drawLightningTube(
                    matrix,
                    consumer,
                    (float) middle.x,
                    (float) middle.y,
                    (float) middle.z,
                    (float) end.x,
                    (float) end.y,
                    (float) end.z,
                    1F,
                    1F,
                    1F,
                    alpha,
                    thickness
            );
        }
    }

    private double pseudoRandom(
            double seed,
            double salt
    ) {
        double value =
                Math.sin(
                        seed * 12.9898
                                + salt * 78.233
                )
                        * 43758.5453;

        return value
                - Math.floor(value);
    }

    private float lightningFlicker(
            double gameTime,
            double seed,
            float frequency
    ) {
        long bucket =
                (long) Math.floor(
                        gameTime
                                * frequency
                );

        double position =
                gameTime
                        * frequency
                        - bucket;

        double chance =
                pseudoRandom(
                        seed,
                        bucket + 17
                );

        if (chance < 0.40) {
            return 0F;
        }

        if (position > 0.34) {
            return 0F;
        }

        return (float) (
                1.0
                        - position
                        / 0.34
        );
    }

    private void renderSphere(
            PoseStack poseStack,
            VertexConsumer consumer,
            int color,
            float radius,
            float alpha,
            float rotationDegrees
    ) {
        float red =
                colorRed(color);

        float green =
                colorGreen(color);

        float blue =
                colorBlue(color);

        float rotationRadians =
                rotationDegrees
                        * Mth.DEG_TO_RAD;

        Matrix4f matrix =
                poseStack.last().pose();

        for (int ring = 0;
             ring < SPHERE_RINGS;
             ring++) {

            float theta1 =
                    (float) Math.PI
                            * ring
                            / SPHERE_RINGS;

            float theta2 =
                    (float) Math.PI
                            * (ring + 1)
                            / SPHERE_RINGS;

            float y1 =
                    Mth.cos(theta1)
                            * radius;

            float y2 =
                    Mth.cos(theta2)
                            * radius;

            float ringRadius1 =
                    Mth.sin(theta1)
                            * radius;

            float ringRadius2 =
                    Mth.sin(theta2)
                            * radius;

            for (int segment = 0;
                 segment < SPHERE_SEGMENTS;
                 segment++) {

                float phi1 =
                        (float) (
                                2 * Math.PI
                                        * segment
                                        / SPHERE_SEGMENTS
                        );

                float phi2 =
                        (float) (
                                2 * Math.PI
                                        * (segment + 1)
                                        / SPHERE_SEGMENTS
                        );

                float phiCenter =
                        (phi1 + phi2)
                                * 0.5F;

                float highlight =
                        Math.max(
                                0F,
                                Mth.cos(
                                        phiCenter
                                                - rotationRadians
                                )
                        );

                float shade =
                        0.72F
                                + 0.28F
                                * highlight;

                float shadedRed =
                        red * shade;

                float shadedGreen =
                        green * shade;

                float shadedBlue =
                        blue * shade;

                addVertex(
                        consumer,
                        matrix,
                        Mth.cos(phi1)
                                * ringRadius1,
                        y1,
                        Mth.sin(phi1)
                                * ringRadius1,
                        shadedRed,
                        shadedGreen,
                        shadedBlue,
                        alpha
                );

                addVertex(
                        consumer,
                        matrix,
                        Mth.cos(phi1)
                                * ringRadius2,
                        y2,
                        Mth.sin(phi1)
                                * ringRadius2,
                        shadedRed,
                        shadedGreen,
                        shadedBlue,
                        alpha
                );

                addVertex(
                        consumer,
                        matrix,
                        Mth.cos(phi2)
                                * ringRadius2,
                        y2,
                        Mth.sin(phi2)
                                * ringRadius2,
                        shadedRed,
                        shadedGreen,
                        shadedBlue,
                        alpha
                );

                addVertex(
                        consumer,
                        matrix,
                        Mth.cos(phi2)
                                * ringRadius1,
                        y1,
                        Mth.sin(phi2)
                                * ringRadius1,
                        shadedRed,
                        shadedGreen,
                        shadedBlue,
                        alpha
                );
            }
        }
    }

    private void drawLightningTube(
            Matrix4f matrix,
            VertexConsumer consumer,
            float x1,
            float y1,
            float z1,
            float x2,
            float y2,
            float z2,
            float red,
            float green,
            float blue,
            float alpha,
            float radius
    ) {
        Vec3 direction =
                new Vec3(
                        x2 - x1,
                        y2 - y1,
                        z2 - z1
                );

        if (direction.lengthSqr()
                < 0.000001D) {
            return;
        }

        direction =
                direction.normalize();

        Vec3 reference =
                Math.abs(direction.y) < 0.9
                        ? new Vec3(
                        0,
                        1,
                        0
                )
                        : new Vec3(
                        1,
                        0,
                        0
                );

        Vec3 side =
                direction.cross(
                        reference
                ).normalize();

        Vec3 side2 =
                direction.cross(
                        side
                ).normalize();

        final int sides =
                6;

        for (int i = 0;
             i < sides;
             i++) {

            double angle1 =
                    Math.PI * 2D
                            * i
                            / sides;

            double angle2 =
                    Math.PI * 2D
                            * (i + 1)
                            / sides;

            Vec3 offset1 =
                    side.scale(
                            Math.cos(angle1)
                                    * radius
                    ).add(
                            side2.scale(
                                    Math.sin(angle1)
                                            * radius
                            )
                    );

            Vec3 offset2 =
                    side.scale(
                            Math.cos(angle2)
                                    * radius
                    ).add(
                            side2.scale(
                                    Math.sin(angle2)
                                            * radius
                            )
                    );

            addVertex(
                    consumer,
                    matrix,
                    x1 + (float) offset1.x,
                    y1 + (float) offset1.y,
                    z1 + (float) offset1.z,
                    red,
                    green,
                    blue,
                    alpha
            );

            addVertex(
                    consumer,
                    matrix,
                    x1 + (float) offset2.x,
                    y1 + (float) offset2.y,
                    z1 + (float) offset2.z,
                    red,
                    green,
                    blue,
                    alpha
            );

            addVertex(
                    consumer,
                    matrix,
                    x2 + (float) offset2.x,
                    y2 + (float) offset2.y,
                    z2 + (float) offset2.z,
                    red,
                    green,
                    blue,
                    alpha
            );

            addVertex(
                    consumer,
                    matrix,
                    x2 + (float) offset1.x,
                    y2 + (float) offset1.y,
                    z2 + (float) offset1.z,
                    red,
                    green,
                    blue,
                    alpha
            );
        }
    }

    private void addVertex(
            VertexConsumer consumer,
            Matrix4f matrix,
            float x,
            float y,
            float z,
            float red,
            float green,
            float blue,
            float alpha
    ) {
        consumer.addVertex(
                        matrix,
                        x,
                        y,
                        z
                )
                .setColor(
                        red,
                        green,
                        blue,
                        alpha
                );
    }

    private float colorRed(
            int color
    ) {
        return (
                (color >> 16)
                        & 0xFF
        ) / 255F;
    }

    private float colorGreen(
            int color
    ) {
        return (
                (color >> 8)
                        & 0xFF
        ) / 255F;
    }

    private float colorBlue(
            int color
    ) {
        return (
                color
                        & 0xFF
        ) / 255F;
    }
}
