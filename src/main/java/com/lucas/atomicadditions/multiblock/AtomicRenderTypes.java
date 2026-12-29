package com.lucas.atomicadditions.multiblock;

import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.VertexFormat;
import net.minecraft.client.renderer.RenderType;

/**
 * Tipo de render do brilho de calor das bobinas (somente cliente).
 * Mesmo padrão usado pelo Mekanism: estende RenderType só para acessar
 * os estados protegidos.
 */
public class AtomicRenderTypes extends RenderType {

    private AtomicRenderTypes(
            String name,
            VertexFormat format,
            VertexFormat.Mode mode,
            int bufferSize,
            boolean affectsCrumbling,
            boolean sortOnUpload,
            Runnable setupState,
            Runnable clearState
    ) {
        super(
                name,
                format,
                mode,
                bufferSize,
                affectsCrumbling,
                sortOnUpload,
                setupState,
                clearState
        );
    }

    /**
     * Desenha o modelo quente com a textura do atlas de blocos, em luz
     * máxima, com transparência: conforme o calor sobe, a textura quente
     * vai substituindo a original (sem somar cores por cima dela).
     */
    public static final RenderType COIL_HEAT = create(
            "atomicadditions_coil_heat",
            DefaultVertexFormat.NEW_ENTITY,
            VertexFormat.Mode.QUADS,
            256,
            false,
            false,
            RenderType.CompositeState.builder()
                    .setShaderState(RENDERTYPE_EYES_SHADER)
                    .setTextureState(BLOCK_SHEET)
                    .setTransparencyState(TRANSLUCENT_TRANSPARENCY)
                    .setLayeringState(POLYGON_OFFSET_LAYERING)
                    .setWriteMaskState(COLOR_WRITE)
                    .createCompositeState(false)
    );
}
