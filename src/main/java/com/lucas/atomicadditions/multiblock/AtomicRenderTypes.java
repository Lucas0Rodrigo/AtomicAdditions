package com.lucas.atomicadditions.multiblock;

import com.lucas.atomicadditions.AtomicAdditions;
import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.VertexFormat;
import net.minecraft.client.renderer.RenderStateShard;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.resources.ResourceLocation;

/**
 * Tipos de render do brilho de calor das bobinas (somente cliente).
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

    private static final ResourceLocation WHITE =
            ResourceLocation.fromNamespaceAndPath(
                    AtomicAdditions.MODID,
                    "textures/misc/white.png"
            );

    /**
     * Redesenha o modelo da bobina usando a própria textura (atlas de blocos),
     * em luz máxima e somando ao que já está na tela.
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
                    .setTransparencyState(LIGHTNING_TRANSPARENCY)
                    .setCullState(NO_CULL)
                    .setWriteMaskState(COLOR_WRITE)
                    .createCompositeState(false)
    );

    /**
     * Igual ao anterior, mas com uma textura branca lisa: preenche todo o
     * formato do modelo com a cor da brasa, inclusive as partes escuras.
     */
    public static final RenderType COIL_HEAT_FLAT = create(
            "atomicadditions_coil_heat_flat",
            DefaultVertexFormat.NEW_ENTITY,
            VertexFormat.Mode.QUADS,
            256,
            false,
            false,
            RenderType.CompositeState.builder()
                    .setShaderState(RENDERTYPE_EYES_SHADER)
                    .setTextureState(
                            new RenderStateShard.TextureStateShard(
                                    WHITE,
                                    false,
                                    false
                            )
                    )
                    .setTransparencyState(LIGHTNING_TRANSPARENCY)
                    .setCullState(NO_CULL)
                    .setWriteMaskState(COLOR_WRITE)
                    .createCompositeState(false)
    );
}
