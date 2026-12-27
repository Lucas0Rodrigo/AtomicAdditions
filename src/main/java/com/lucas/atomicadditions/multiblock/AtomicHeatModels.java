package com.lucas.atomicadditions.multiblock;

import com.lucas.atomicadditions.AtomicAdditions;
import net.minecraft.resources.ResourceLocation;

/**
 * Modelos "quentes" das bobinas, desenhados por cima do modelo normal
 * quando a bobina está recebendo energia. Cada um herda a geometria do
 * modelo original e só troca as texturas (arquivos *_hot.png).
 */
public final class AtomicHeatModels {

    public static final ResourceLocation NIOBIUM =
            ResourceLocation.fromNamespaceAndPath(
                    AtomicAdditions.MODID,
                    "block/niobium_coil_hot"
            );

    public static final ResourceLocation MEKANISM =
            ResourceLocation.fromNamespaceAndPath(
                    AtomicAdditions.MODID,
                    "block/mekanism_coil_hot"
            );

    private AtomicHeatModels() {
    }
}
