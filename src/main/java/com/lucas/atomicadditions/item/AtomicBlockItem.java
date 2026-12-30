package com.lucas.atomicadditions.item;

import com.lucas.atomicadditions.AtomicAdditions;
import java.util.List;
import javax.annotation.Nullable;
import mekanism.api.text.EnumColor;
import mekanism.client.key.MekKeyHandler;
import mekanism.client.key.MekanismKeyHandler;
import mekanism.common.MekanismLang;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.api.distmarker.OnlyIn;

/**
 * Item de bloco com a descrição "Segure SHIFT + N", igual ao Mekanism.
 * A descrição vem da chave de idioma description.atomicadditions.<nome>.
 */
public class AtomicBlockItem extends BlockItem {

    private final String descriptionKey;

    public AtomicBlockItem(
            Block block,
            Properties properties,
            String name
    ) {
        super(block, properties);

        this.descriptionKey =
                "description." + AtomicAdditions.MODID + "." + name;
    }

    @Override
    @OnlyIn(Dist.CLIENT)
    public void appendHoverText(
            ItemStack stack,
            @Nullable Level level,
            List<Component> tooltip,
            TooltipFlag flag
    ) {
        if (MekKeyHandler.isKeyPressed(
                MekanismKeyHandler.descriptionKey
        )) {
            tooltip.add(Component.translatable(descriptionKey));
        } else {
            tooltip.add(
                    MekanismLang.HOLD_FOR_DESCRIPTION.translateColored(
                            EnumColor.GRAY,
                            EnumColor.AQUA,
                            MekanismKeyHandler.descriptionKey
                                    .getTranslatedKeyMessage()
                    )
            );
        }
    }
}
