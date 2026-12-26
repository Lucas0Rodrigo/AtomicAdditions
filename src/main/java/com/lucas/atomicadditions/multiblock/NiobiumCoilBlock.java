package com.lucas.atomicadditions.multiblock;

import net.minecraft.core.BlockPos;
import net.minecraft.world.level.BlockGetter;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.shapes.CollisionContext;
import net.minecraft.world.phys.shapes.VoxelShape;

/**
 * Bobina de Nióbio: pode ser usada no lugar da Supercharged Coil
 * dentro do AMR e reduz a energia gasta por receita quando a Porta
 * dela está recebendo energia.
 */
public class NiobiumCoilBlock extends Block {

    private static final VoxelShape SHAPE =
            Block.box(2.0D, 0.0D, 2.0D, 14.0D, 16.0D, 14.0D);

    public NiobiumCoilBlock(
            BlockBehaviour.Properties properties
    ) {
        super(properties);
    }

    @Override
    public VoxelShape getShape(
            BlockState state,
            BlockGetter level,
            BlockPos pos,
            CollisionContext context
    ) {
        return SHAPE;
    }
}
